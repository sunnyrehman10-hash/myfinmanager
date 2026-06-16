import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// Known sender and subject filters
const KNOWN_SENDERS = [
  "onlinesbicard@sbicard.com",
  "alerts@hdfcbank.bank.in",
  "hsbc@mail.hsbc.co.in",
  "alerts@axis.bank.in",
  "credit_cards@icici.bank.in",
  "alerts@hdfcbank.net",
  "customercare@icicibank.com",
  "customernotification@icici.bank.in",
];

const KNOWN_SUBJECTS = [
  "transaction alert from phonepe sbi card",
  "transaction alert from bpcl octane card",
  "transaction alert from cashback sbi card",
  "debited via credit card",
  "a payment was made using your credit card",
  "used your hsbc credit card",
  "spent on credit card no",
  "transaction alert for your icici bank credit card",
  "was debited from your a/c no",
  "account update for your hdfc bank a/c",
  "you have done a upi txn",
  "transaction alert for your icici bank account",
  "transaction through icici bank imobile",
];

// Extracted transaction interface
interface ExtractedTransaction {
  transaction_date: string;
  transaction_time: string;
  amount: string;
  transaction_type: "debit" | "credit";
  payment_method: string;
  merchant_name: string;
  merchant_category: string;
  account_name: string;
}

// Filter emails by sender and subject
function isFinanceEmail(subject: string, from: string): boolean {
  const subjectLower = subject.toLowerCase();
  const fromLower = from.toLowerCase();

  const senderMatch = KNOWN_SENDERS.some(s => fromLower.includes(s));
  const subjectMatch = KNOWN_SUBJECTS.some(k => subjectLower.includes(k));

  return senderMatch || subjectMatch;
}

// Extract transaction details using Ollama AI
async function extractWithOllama(emailSubject: string, emailFrom: string, emailBody: string): Promise<ExtractedTransaction | null> {
  const ollamaUrl = Deno.env.get("OLLAMA_API_URL") || "http://127.0.0.1:11434";
  
  const prompt = `You are a strict financial transaction extraction engine. Extract transaction details from the following banking email and respond ONLY with valid JSON, no markdown, no extra text.

Email Subject: ${emailSubject}
Email From: ${emailFrom}
Email Body:
${emailBody}

Extract and return ONLY this JSON structure (use empty string "" if value not found, use "unknown" for categories):
{
  "transaction_date": "YYYY-MM-DD format date",
  "transaction_time": "HH:MM:SS format time or empty",
  "amount": "numeric value only (no currency symbols)",
  "transaction_type": "debit or credit",
  "payment_method": "card/upi/bank_transfer/neft/rtgs/etc",
  "merchant_name": "merchant or recipient name",
  "merchant_category": "category like food, fuel, shopping, entertainment, etc",
  "account_name": "account identifier or card ending digits"
}`;

  try {
    const response = await fetch(`${ollamaUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: Deno.env.get("OLLAMA_MODEL") || "qwen2.5-coder:1.5b",
        messages: [
          {
            role: "system",
            content: "You are a strict financial transaction extraction engine. Respond only with valid JSON.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.3,
        top_p: 0.9,
      }),
    });

    const result = await response.json() as { choices?: { message?: { content: string } }[] };
    const content = result.choices?.[0]?.message?.content;

    if (!content) {
      console.error("No content from Ollama model");
      return null;
    }

    // Extract JSON from response (handle markdown code blocks)
    let jsonStr = content;
    const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1];
    } else {
      const directMatch = content.match(/\{[\s\S]*\}/);
      if (directMatch) {
        jsonStr = directMatch[0];
      }
    }

    const extracted = JSON.parse(jsonStr) as ExtractedTransaction;
    
    // Validate required fields
    if (!extracted.amount || !extracted.transaction_date) {
      console.error("Missing required fields in extraction");
      return null;
    }

    return extracted;
  } catch (error) {
    console.error("Ollama extraction error:", error);
    return null;
  }
}

// Account detection based on text patterns
function detectAccount(text: string): string {
  const t = text.toLowerCase();
  if (t.includes("6855")) return "HDFC Account";
  if (t.includes("3790")) return "HDFC Tata NeuCard";
  if (t.includes("8598")) return "HDFC - Debit Card";
  if (t.includes("6519") || (t.includes("519") && !t.includes("6519"))) return "ICICI Account";
  if (t.includes("7008")) return "ICICI Amazon Card";
  if (t.includes("8513")) return "Axis Account";
  if (t.includes("0557")) return "Axis IOCL Card";
  if (t.includes("phonepe") && t.includes("sbi")) return "SBI Card - PhonePe";
  return "Unknown Account";
}

// Main handler
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/imap-extract/, "");

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const authHeader = req.headers.get("Authorization");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const clientSupabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader ?? "" } },
  });
  const serviceSupabase = createClient(supabaseUrl, serviceRoleKey);

  const { data: { user }, error: authError } = await clientSupabase.auth.getUser();
  if (authError || !user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
  }

  try {
    // -----------------------------------------------------------------------
    // POST /extract — process email and extract transaction with AI
    // -----------------------------------------------------------------------
    if (path === "/extract" && req.method === "POST") {
      const { emailSubject, emailFrom, emailBody, messageId } = await req.json() as {
        emailSubject: string;
        emailFrom: string;
        emailBody: string;
        messageId: string;
      };

      if (!emailSubject || !emailBody) {
        return new Response(
          JSON.stringify({ error: "Missing emailSubject or emailBody" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Filter by sender and subject
      if (!isFinanceEmail(emailSubject, emailFrom)) {
        return new Response(
          JSON.stringify({ skipped: true, reason: "Email does not match finance email filters" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Extract transaction using Ollama AI
      const extracted = await extractWithOllama(emailSubject, emailFrom, emailBody);

      if (!extracted || !extracted.amount) {
        return new Response(
          JSON.stringify({ skipped: true, reason: "No transaction amount found" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Detect account
      const accountName = extracted.account_name || detectAccount(emailBody);

      // Determine transaction type
      const txnType = extracted.transaction_type === "credit" ? "income" : "expense";

      // Fetch user's categories
      const { data: categories } = await serviceSupabase
        .from("categories")
        .select("id, name, type")
        .eq("user_id", user.id);

      // Fetch merchant aliases
      const { data: aliases } = await serviceSupabase
        .from("merchant_aliases")
        .select("raw_name, category_id, normalized_name")
        .eq("user_id", user.id);

      // Match category via alias or merchant category
      let categoryId: string | null = null;
      
      if (extracted.merchant_name && aliases) {
        const alias = (aliases as { raw_name: string; category_id: string; normalized_name: string }[])
          .find(a => a.raw_name.toLowerCase() === extracted.merchant_name!.toLowerCase() ||
                     extracted.merchant_name!.toLowerCase().includes(a.raw_name.toLowerCase()));
        if (alias) categoryId = alias.category_id;
      }

      // Fallback to category name match if merchant category provided
      if (!categoryId && extracted.merchant_category && categories) {
        const categoryName = extracted.merchant_category.charAt(0).toUpperCase() + extracted.merchant_category.slice(1);
        const matched = (categories as { id: string; name: string; type: string }[])
          .find(c => c.name.toLowerCase().includes(categoryName.toLowerCase()) && c.type === txnType);
        if (matched) categoryId = matched.id;
      }

      // Fallback to "Others" or "Other Income"
      if (!categoryId && categories) {
        const fallbackName = txnType === "income" ? "Other Income" : "Others";
        const fallback = (categories as { id: string; name: string; type: string }[])
          .find(c => c.name === fallbackName && c.type === txnType);
        if (fallback) categoryId = fallback.id;
      }

      // Check for duplicate
      const { data: existingTx } = await serviceSupabase
        .from("transactions")
        .select("id")
        .eq("user_id", user.id)
        .eq("source", "email")
        .like("notes", `%[imap:${messageId}]%`)
        .maybeSingle();

      if (existingTx) {
        return new Response(
          JSON.stringify({ skipped: true, reason: "Transaction already imported (duplicate)" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const notes = `${accountName} [imap:${messageId}]`;

      // Insert transaction
      const { data: newTx, error: insertError } = await serviceSupabase
        .from("transactions")
        .insert({
          user_id: user.id,
          type: txnType,
          amount: Math.abs(parseFloat(extracted.amount)),
          date: extracted.transaction_date,
          category_id: categoryId,
          merchant: extracted.merchant_name || "Unknown",
          notes,
          source: "email",
        })
        .select()
        .single();

      if (insertError) {
        throw insertError;
      }

      return new Response(
        JSON.stringify({
          success: true,
          transaction: newTx,
          extracted,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // -----------------------------------------------------------------------
    // GET /models — list available Ollama models
    // -----------------------------------------------------------------------
    if (path === "/models" && req.method === "GET") {
      const ollamaUrl = Deno.env.get("OLLAMA_API_URL") || "http://127.0.0.1:11434";
      
      try {
        const response = await fetch(`${ollamaUrl}/api/tags`);
        const data = await response.json() as { models?: { name: string }[] };
        
        return new Response(
          JSON.stringify({
            available: data.models?.map(m => m.name) || [],
            currentModel: Deno.env.get("OLLAMA_MODEL") || "qwen2.5-coder:1.5b",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } catch {
        return new Response(
          JSON.stringify({ error: "Could not reach Ollama API" }),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers: corsHeaders });

  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("imap-extract error:", msg);
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
