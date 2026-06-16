import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// ---------------------------------------------------------------------------
// Known sender filters
// ---------------------------------------------------------------------------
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

// ---------------------------------------------------------------------------
// Account detection
// ---------------------------------------------------------------------------
function detectAccount(text: string): string {
  const t = text;
  if (t.includes("6855")) return "HDFC Account";
  if (t.includes("3790")) return "HDFC Tata NeuCard";
  if (t.includes("8598")) return "HDFC - Debit Card";
  if (t.includes("6519") || (t.includes("519") && !t.includes("6519"))) return "ICICI Account";
  if (t.includes("7008")) return "ICICI Amazon Card";
  if (t.includes("8513")) return "Axis Account";
  if (t.includes("0557")) return "Axis IOCL Card";
  if (t.toLowerCase().includes("phonepe") && t.toLowerCase().includes("sbi")) return "SBI Card - PhonePe";
  return "Unknown Account";
}

// ---------------------------------------------------------------------------
// Transaction parser — all Indian bank email formats
// ---------------------------------------------------------------------------
interface ParsedTransaction {
  amount: number | null;
  merchant: string | null;
  date: string | null;
  account: string;
  type: "expense" | "income";
}

function parseEmailBody(body: string): ParsedTransaction {
  const text = body.replace(/\s+/g, " ").trim();

  // Amount patterns (debit/credit detection)
  const amountPatterns = [
    { re: /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/gi, idx: 1 },
    { re: /([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|₹)/gi, idx: 1 },
  ];
  let amount: number | null = null;
  for (const { re, idx } of amountPatterns) {
    const m = re.exec(text);
    if (m) { amount = parseFloat(m[idx].replace(/,/g, "")); break; }
  }

  // Merchant patterns
  const merchantPatterns = [
    /at\s+([A-Za-z0-9 _\-\.&']+?)(?:\s+on\s|\s+dated|\s+via|\s+ref|\s+for\s|\.|,|$)/i,
    /to\s+([A-Za-z0-9 _\-\.&']+?)(?:\s+on\s|\s+dated|\s+via|\s+ref|\.|,|$)/i,
    /merchant[:\s]+([A-Za-z0-9 _\-\.&']+?)(?:\s+on\s|\s+dated|\.|,|$)/i,
    /towards\s+([A-Za-z0-9 _\-\.&']+?)(?:\s+on\s|\s+dated|\.|,|$)/i,
    /for\s+([A-Za-z0-9 _\-\.&']+?)(?:\s+on\s|\s+dated|\.|,|$)/i,
    /trf\s+to\s+([A-Za-z0-9 _\-\.&']+?)(?:\s|\.)/i,
    /paid\s+to\s+([A-Za-z0-9 _\-\.&']+?)(?:\s+on\s|\s+dated|\.|,|$)/i,
  ];
  let merchant: string | null = null;
  for (const re of merchantPatterns) {
    const m = text.match(re);
    if (m) { merchant = m[1].trim().replace(/\s+/g, " "); break; }
  }
  // Fallback: UPI VPA often readable
  if (!merchant) {
    const vpa = text.match(/UPI\s*[-:]?\s*([a-zA-Z0-9._@-]{5,40})/i);
    if (vpa) merchant = vpa[1];
  }

  // Date
  const datePatterns = [
    /(\d{2}[\/\-\.]\d{2}[\/\-\.]\d{4})/,
    /(\d{2}[\/\-\.]\d{2}[\/\-\.]\d{2})\b/,
    /(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4})/i,
    /(\d{4}[\/\-\.]\d{2}[\/\-\.]\d{2})/,
  ];
  let date: string | null = null;
  for (const re of datePatterns) {
    const m = text.match(re);
    if (m) {
      try {
        const raw = m[1].replace(/[\/\.]/g, "-");
        let d: Date;
        // Handle dd-mm-yyyy vs yyyy-mm-dd
        const parts = raw.split("-");
        if (parts[0].length === 4) {
          d = new Date(raw);
        } else if (parseInt(parts[0]) > 12) {
          d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
        } else {
          d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
        }
        if (!isNaN(d.getTime())) {
          date = d.toISOString().split("T")[0];
        }
      } catch {}
      if (date) break;
    }
  }
  if (!date) date = new Date().toISOString().split("T")[0];

  // Credit detection (refund, credited, received)
  const creditKeywords = /credited|credit|refund|received|cashback/i;
  const type = creditKeywords.test(text) ? "income" : "expense";

  return { amount, merchant, date, account: detectAccount(text), type };
}

// ---------------------------------------------------------------------------
// Email subject filter
// ---------------------------------------------------------------------------
function isFinanceEmail(subject: string, from: string): boolean {
  const subjectLower = subject.toLowerCase();
  const fromLower = from.toLowerCase();

  const senderMatch = KNOWN_SENDERS.some(s => fromLower.includes(s));
  const subjectMatch = KNOWN_SUBJECTS.some(k => subjectLower.includes(k));

  return senderMatch || subjectMatch;
}

// ---------------------------------------------------------------------------
// Gmail API helpers
// ---------------------------------------------------------------------------
async function refreshAccessToken(refreshToken: string, clientId: string, clientSecret: string): Promise<{ access_token: string; expires_in: number } | null> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });
  if (!res.ok) return null;
  return res.json();
}

async function fetchGmailMessages(
  accessToken: string,
  maxResults = 50,
  pageToken?: string
): Promise<{ messages: { id: string }[]; nextPageToken?: string; resultSizeEstimate: number }> {
  const query = encodeURIComponent(
    `(from:(${KNOWN_SENDERS.join(" OR ")}) OR subject:(transaction alert debit credit payment)) category:primary`
  );
  const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=${maxResults}${pageToken ? `&pageToken=${pageToken}` : ""}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw new Error(`Gmail list error ${res.status}: ${await res.text()}`);
  return res.json();
}

async function fetchMessageDetail(accessToken: string, messageId: string): Promise<{ snippet: string; payload: unknown; internalDate: string; id: string }> {
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Gmail get message error ${res.status}`);
  return res.json();
}

function extractEmailText(payload: unknown): { subject: string; from: string; body: string } {
  const p = payload as { headers?: { name: string; value: string }[]; parts?: unknown[]; body?: { data?: string } };
  const headers = p.headers ?? [];
  const subject = headers.find((h) => h.name === "Subject")?.value ?? "";
  const from = headers.find((h) => h.name === "From")?.value ?? "";

  function decodePart(part: unknown): string {
    const pp = part as { mimeType?: string; body?: { data?: string }; parts?: unknown[] };
    if (pp.parts?.length) {
      return pp.parts.map(decodePart).join(" ");
    }
    if (pp.body?.data) {
      try {
        return atob(pp.body.data.replace(/-/g, "+").replace(/_/g, "/"));
      } catch { return ""; }
    }
    return "";
  }

  const body = decodePart(p);
  const snippet = (p as { snippet?: string }).snippet ?? "";
  return { subject, from, body: body || snippet };
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/gmail-sync/, "");

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const googleClientId = Deno.env.get("GOOGLE_CLIENT_ID") ?? "";
  const googleClientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "";

  // Auth header from client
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
    // GET /auth-url — generate OAuth consent URL
    // -----------------------------------------------------------------------
    if (path === "/auth-url" && req.method === "GET") {
      if (!googleClientId) {
        return new Response(JSON.stringify({ error: "GOOGLE_CLIENT_ID not configured" }), { status: 500, headers: corsHeaders });
      }
      const redirectUri = `${supabaseUrl}/functions/v1/gmail-sync/callback`;
      const scope = [
        "https://www.googleapis.com/auth/gmail.readonly",
        "https://www.googleapis.com/auth/userinfo.email",
      ].join(" ");
      const state = user.id; // use user id as CSRF state
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
        `client_id=${encodeURIComponent(googleClientId)}` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&response_type=code` +
        `&scope=${encodeURIComponent(scope)}` +
        `&access_type=offline` +
        `&prompt=consent` +
        `&state=${encodeURIComponent(state)}`;
      return new Response(JSON.stringify({ url: authUrl }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // -----------------------------------------------------------------------
    // GET /callback — handle OAuth redirect from Google
    // -----------------------------------------------------------------------
    if (path === "/callback" && req.method === "GET") {
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state"); // user id
      const error = url.searchParams.get("error");

      const appOrigin = Deno.env.get("APP_ORIGIN") ?? "http://localhost:5173";

      if (error || !code || !state) {
        return Response.redirect(`${appOrigin}/#/gmail-sync?error=${encodeURIComponent(error ?? "missing_code")}`, 302);
      }

      const redirectUri = `${supabaseUrl}/functions/v1/gmail-sync/callback`;
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: googleClientId,
          client_secret: googleClientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });

      if (!tokenRes.ok) {
        const err = await tokenRes.text();
        console.error("Token exchange failed:", err);
        return Response.redirect(`${appOrigin}/#/gmail-sync?error=token_exchange_failed`, 302);
      }

      const tokens = await tokenRes.json() as { access_token: string; refresh_token?: string; expires_in: number };

      // Get Gmail address
      const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      const profile = profileRes.ok ? await profileRes.json() as { email?: string } : {};

      const expiry = new Date(Date.now() + (tokens.expires_in - 60) * 1000).toISOString();

      await serviceSupabase.from("gmail_tokens").upsert({
        user_id: state,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token ?? null,
        token_expiry: expiry,
        gmail_email: profile.email ?? null,
        connected_at: new Date().toISOString(),
      }, { onConflict: "user_id" });

      return Response.redirect(`${appOrigin}/#/gmail-sync?connected=1`, 302);
    }

    // -----------------------------------------------------------------------
    // POST /sync — fetch emails, parse, insert transactions
    // -----------------------------------------------------------------------
    if (path === "/sync" && req.method === "POST") {
      // Load token
      const { data: tokenRow } = await serviceSupabase
        .from("gmail_tokens")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!tokenRow) {
        return new Response(JSON.stringify({ error: "Gmail not connected" }), { status: 400, headers: corsHeaders });
      }

      let accessToken = tokenRow.access_token;

      // Refresh if expired or about to expire
      const expiry = tokenRow.token_expiry ? new Date(tokenRow.token_expiry) : null;
      if (!expiry || expiry <= new Date()) {
        if (!tokenRow.refresh_token) {
          return new Response(JSON.stringify({ error: "Token expired and no refresh token — please reconnect Gmail" }), { status: 400, headers: corsHeaders });
        }
        const refreshed = await refreshAccessToken(tokenRow.refresh_token, googleClientId, googleClientSecret);
        if (!refreshed) {
          return new Response(JSON.stringify({ error: "Token refresh failed — please reconnect Gmail" }), { status: 400, headers: corsHeaders });
        }
        accessToken = refreshed.access_token;
        const newExpiry = new Date(Date.now() + (refreshed.expires_in - 60) * 1000).toISOString();
        await serviceSupabase.from("gmail_tokens").update({ access_token: accessToken, token_expiry: newExpiry }).eq("user_id", user.id);
      }

      // Fetch user's categories for matching
      const { data: categories } = await serviceSupabase
        .from("categories")
        .select("id, name, type")
        .eq("user_id", user.id);

      const { data: aliases } = await serviceSupabase
        .from("merchant_aliases")
        .select("raw_name, category_id, normalized_name")
        .eq("user_id", user.id);

      // List messages
      let allMessages: { id: string }[] = [];
      let pageToken: string | undefined;
      do {
        const listResult = await fetchGmailMessages(accessToken, 100, pageToken);
        allMessages = allMessages.concat(listResult.messages ?? []);
        pageToken = listResult.nextPageToken;
      } while (pageToken && allMessages.length < 500);

      // Fetch existing email-source transaction IDs to avoid duplicates
      // We use the gmail message id stored in merchant notes pattern to deduplicate
      const { data: existingEmailTx } = await serviceSupabase
        .from("transactions")
        .select("notes")
        .eq("user_id", user.id)
        .eq("source", "email")
        .not("notes", "is", null);

      const importedMsgIds = new Set<string>(
        (existingEmailTx ?? [])
          .map((t: { notes: string }) => {
            const m = t.notes?.match(/\[gmail:([a-zA-Z0-9_-]+)\]/);
            return m ? m[1] : null;
          })
          .filter(Boolean) as string[]
      );

      let emailsFound = 0;
      let imported = 0;
      const skipped: string[] = [];

      for (const msg of allMessages) {
        if (importedMsgIds.has(msg.id)) continue;

        let detail: Awaited<ReturnType<typeof fetchMessageDetail>>;
        try {
          detail = await fetchMessageDetail(accessToken, msg.id);
        } catch (e) {
          skipped.push(msg.id);
          continue;
        }

        const { subject, from, body } = extractEmailText(detail.payload);

        if (!isFinanceEmail(subject, from)) continue;

        emailsFound++;

        const parsed = parseEmailBody(body + " " + subject);
        if (!parsed.amount || parsed.amount <= 0) continue;

        // Match category via alias
        let categoryId: string | null = null;
        if (parsed.merchant && aliases) {
          const alias = (aliases as { raw_name: string; category_id: string; normalized_name: string }[])
            .find(a => a.raw_name.toLowerCase() === parsed.merchant!.toLowerCase() ||
                       parsed.merchant!.toLowerCase().includes(a.raw_name.toLowerCase()));
          if (alias) categoryId = alias.category_id;
        }
        // Auto-match "Others" / "Other Income" category if no alias
        if (!categoryId && categories) {
          const fallbackName = parsed.type === "income" ? "Other Income" : "Others";
          const fallback = (categories as { id: string; name: string; type: string }[])
            .find(c => c.name === fallbackName && c.type === parsed.type);
          if (fallback) categoryId = fallback.id;
        }

        const notes = `${parsed.account} [gmail:${msg.id}]`;

        const { error: insertError } = await serviceSupabase.from("transactions").insert({
          user_id: user.id,
          type: parsed.type,
          amount: parsed.amount,
          date: parsed.date,
          category_id: categoryId,
          merchant: parsed.merchant,
          notes,
          source: "email",
        });

        if (!insertError) {
          imported++;
          importedMsgIds.add(msg.id);
        }
      }

      // Log the sync
      await serviceSupabase.from("gmail_sync_log").insert({
        user_id: user.id,
        emails_found: emailsFound,
        transactions_imported: imported,
      });

      return new Response(
        JSON.stringify({ success: true, emails_found: emailsFound, imported, skipped: skipped.length }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // -----------------------------------------------------------------------
    // GET /status — connected account info + last sync
    // -----------------------------------------------------------------------
    if (path === "/status" && req.method === "GET") {
      const [{ data: token }, { data: logs }] = await Promise.all([
        serviceSupabase.from("gmail_tokens").select("gmail_email, connected_at, token_expiry").eq("user_id", user.id).maybeSingle(),
        serviceSupabase.from("gmail_sync_log").select("*").eq("user_id", user.id).order("synced_at", { ascending: false }).limit(10),
      ]);
      return new Response(
        JSON.stringify({ connected: !!token, token, logs: logs ?? [] }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // -----------------------------------------------------------------------
    // DELETE /disconnect — remove stored token
    // -----------------------------------------------------------------------
    if (path === "/disconnect" && req.method === "DELETE") {
      await serviceSupabase.from("gmail_tokens").delete().eq("user_id", user.id);
      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers: corsHeaders });

  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("gmail-sync error:", msg);
    return new Response(JSON.stringify({ error: msg }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
