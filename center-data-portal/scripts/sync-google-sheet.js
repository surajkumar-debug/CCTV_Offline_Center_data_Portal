import "dotenv/config";
import { google } from "googleapis";

const required = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "GOOGLE_SERVICE_ACCOUNT_JSON", "GOOGLE_SHEET_ID"];
for (const name of required) if (!process.env[name]) throw new Error(`Missing environment variable: ${name}`);

const tab = process.env.GOOGLE_SHEET_TAB || "Center List Datewise";
const headerRow = Number(process.env.GOOGLE_HEADER_ROW || 3);
const serviceAccount = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);

const auth = new google.auth.GoogleAuth({
  credentials: serviceAccount,
  scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"]
});
const sheets = google.sheets({ version: "v4", auth });

const quotedTab = `'${tab.replaceAll("'", "''")}'`;
const response = await sheets.spreadsheets.values.get({
  spreadsheetId: process.env.GOOGLE_SHEET_ID,
  range: `${quotedTab}!A${headerRow}:ZZ`,
  valueRenderOption: "UNFORMATTED_VALUE"
});
const values = response.data.values || [];
if (values.length < 1) throw new Error("No header row returned. Check tab name and header row number.");

const headers = values[0].map(v => String(v ?? "").trim());
const key = s => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const findColumn = name => headers.findIndex(h => key(h) === key(name));
const vendorCodeIndex = findColumn("Vendor Code");
const vendorTypeIndex = findColumn("Vendor Type");
if (vendorCodeIndex < 0) throw new Error('Header "Vendor Code" was not found in row ' + headerRow);
if (vendorTypeIndex < 0) throw new Error('Header "Vendor Type" was not found in row ' + headerRow);

const seen = new Map();
const dataRows = values.slice(1);
const rows = [];
for (let i = 0; i < dataRows.length; i++) {
  const cells = dataRows[i] || [];
  if (cells.every(v => v === "" || v === null || v === undefined)) continue;
  const rowData = {};
  headers.forEach((header, j) => {
    if (!header) return;
    let name = header;
    let suffix = 2;
    while (Object.hasOwn(rowData, name)) name = `${header} (${suffix++})`;
    rowData[name] = cells[j] ?? null;
  });
  rows.push({
    // Actual Google Sheets row number; blank rows are skipped but original row index is retained.
    sheet_row_number: headerRow + 1 + i,
    vendor_code: String(cells[vendorCodeIndex] ?? "").trim(),
    vendor_type: String(cells[vendorTypeIndex] ?? "").trim(),
    row_data: rowData
  });
}
if (!rows.length) throw new Error("No data rows found; refusing to replace database with an empty snapshot.");

const endpoint = `${process.env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/rpc/replace_center_list_snapshot`;
const result = await fetch(endpoint, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "apikey": process.env.SUPABASE_SERVICE_ROLE_KEY,
    "Authorization": `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`
  },
  body: JSON.stringify({ p_rows: rows })
});
const body = await result.text();
if (!result.ok) throw new Error(`Supabase sync failed (${result.status}): ${body}`);
console.log(`Synced ${body} rows from "${tab}" at ${new Date().toISOString()}.`);
