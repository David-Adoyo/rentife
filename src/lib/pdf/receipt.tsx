import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { ksh } from "@/lib/money";

/** Payment receipt (masterplan §7.4): number, amount, what it paid, balance, and a QR to the public check page. */
export type ReceiptData = {
  org: string; orgPhone: string | null; logoUrl: string; brand?: string; brandText?: string; propertyLogo?: string | null; number: string; paidAt: string; amount: number; ref: string; channel: string;
  tenant: string; unitCode: string; property: string; payer: string;
  applied: { description: string; amount: number }[]; credit: number; balanceAfter: number; qr: string; verifyUrl: string; voided: boolean;
};

const plum = "#4a2052", pink = "#b0236c", grey = "#6b5c68", cream = "#f5f1f0", line = "#e6dde3", green = "#1e7a4f";
const s = StyleSheet.create({
  page: { padding: 36, fontSize: 10, color: "#1a1219", fontFamily: "Helvetica" },
  band: { backgroundColor: plum, borderRadius: 14, padding: 18, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  logo: { width: 104, height: 26 },
  logoBox: { backgroundColor: "#ffffff", borderRadius: 8, padding: 4 },
  propLogo: { width: 64, height: 40, objectFit: "contain" },
  org: { color: "#fff", fontSize: 12, fontFamily: "Helvetica-Bold", textAlign: "right" },
  orgSub: { color: "#fff", fontSize: 9, opacity: 0.85, textAlign: "right", marginTop: 2 },
  kind: { fontSize: 9, fontFamily: "Helvetica-Bold", color: pink, letterSpacing: 1.2, marginTop: 22 },
  amount: { fontSize: 30, fontFamily: "Helvetica-Bold", color: plum, marginTop: 4 },
  void: { marginTop: 10, padding: 10, borderRadius: 8, backgroundColor: "#fbe9e7", color: "#b3261e", fontFamily: "Helvetica-Bold" },
  row: { flexDirection: "row", gap: 16, marginTop: 16 },
  box: { flex: 1, backgroundColor: cream, borderRadius: 10, padding: 12 },
  label: { fontSize: 8, color: grey, fontFamily: "Helvetica-Bold", letterSpacing: 0.8, marginBottom: 3 },
  bold: { fontFamily: "Helvetica-Bold" },
  tr: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 0.6, borderColor: line, paddingVertical: 5 },
  th: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1.2, borderColor: plum, paddingBottom: 5, fontFamily: "Helvetica-Bold", color: plum, fontSize: 8.5, marginTop: 18 },
  bal: { flexDirection: "row", justifyContent: "space-between", marginTop: 10, paddingTop: 6, borderTopWidth: 1.2, borderColor: plum },
  balText: { fontSize: 12, fontFamily: "Helvetica-Bold", color: plum },
  verify: { marginTop: 22, flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1.2, borderColor: plum, borderRadius: 10, padding: 12 },
  qr: { width: 74, height: 74 },
  foot: { position: "absolute", bottom: 24, left: 36, right: 36, fontSize: 8, color: grey, textAlign: "center" },
});
const date = (d: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", dateStyle: "long", timeStyle: "short" }).format(new Date(d));

export function ReceiptDocument(d: ReceiptData) {
  return (
    <Document title={`Receipt ${d.number}`} author={d.org} creator="Rentife">
      <Page size="A5" style={s.page}>
        <View style={[s.band, d.brand ? { backgroundColor: d.brand } : {}]}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {d.propertyLogo ? <View style={s.logoBox}><Image src={d.propertyLogo} style={s.propLogo} /></View> : <Image src={d.logoUrl} style={s.logo} />}
          <View>
            <Text style={[s.org, d.brandText ? { color: d.brandText } : {}]}>{d.propertyLogo ? d.property : d.org}</Text>
            <Text style={[s.orgSub, d.brandText ? { color: d.brandText } : {}]}>{d.propertyLogo ? d.org : ""}{d.propertyLogo && d.orgPhone ? " · " : ""}{d.orgPhone ?? ""}</Text>
          </View>
        </View>
        <Text style={s.kind}>RECEIPT {d.number}</Text>
        <Text style={s.amount}>{ksh(d.amount)}</Text>
        <Text style={{ color: grey, marginTop: 2 }}>Received {date(d.paidAt)} · {d.channel} {d.ref}</Text>
        {d.voided && <Text style={s.void}>CANCELLED: this payment was reversed.</Text>}
        <View style={s.row}>
          <View style={s.box}><Text style={s.label}>TENANT</Text><Text style={s.bold}>{d.tenant}</Text>{d.payer && d.payer.toUpperCase() !== d.tenant.toUpperCase() && <Text style={{ marginTop: 2, color: grey }}>Paid by {d.payer}</Text>}</View>
          <View style={s.box}><Text style={s.label}>UNIT</Text><Text style={s.bold}>{d.unitCode}</Text><Text style={{ marginTop: 2 }}>{d.property}</Text></View>
        </View>
        <View style={s.th}><Text>Paid towards</Text><Text>Amount</Text></View>
        {d.applied.map((a, i) => <View key={i} style={s.tr}><Text>{a.description}</Text><Text>{ksh(a.amount)}</Text></View>)}
        {d.credit > 0 && <View style={s.tr}><Text>Kept as credit for your next rent</Text><Text style={{ color: green }}>{ksh(d.credit)}</Text></View>}
        <View style={s.bal}><Text style={s.balText}>{d.balanceAfter < 0 ? "Your credit now" : "Balance still owed"}</Text><Text style={s.balText}>{ksh(Math.abs(d.balanceAfter))}</Text></View>
        <View style={s.verify} wrap={false}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={d.qr} style={s.qr} />
          <View style={{ flex: 1 }}>
            <Text style={s.bold}>Check this receipt is genuine</Text>
            <Text style={{ marginTop: 3, color: grey }}>Scan the code or visit {d.verifyUrl.replace(/^https?:\/\//, "")}</Text>
          </View>
        </View>
        <Text style={s.foot} fixed>Issued automatically by Rentife for {d.org}. Rent is paid directly to the landlord’s own M-Pesa.</Text>
      </Page>
    </Document>
  );
}
