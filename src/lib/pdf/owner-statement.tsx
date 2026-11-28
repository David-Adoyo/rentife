import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { ksh } from "@/lib/money";

/** Owner statement (masterplan §7.11): premium, branded, one page per month. */
export type OwnerStatementData = {
  org: string; orgPhone: string | null; logoUrl: string; owner: string; period: string; generated: string;
  gross: number; commission: number; expenses: number; carriedIn: number; due: number; remit: number; carryOut: number;
  rateLabel: string; byProperty: { name: string; received: number; units: number; occupied: number }[];
  expenseLines: { description: string; category: string; amount: number; status: string; spent_on: string }[];
  remittedRef: string | null;
};
const plum = "#4a2052", pink = "#b0236c", grey = "#6b5c68", cream = "#f5f1f0", line = "#e6dde3", green = "#1e7a4f";
const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, color: "#1a1219", fontFamily: "Helvetica" },
  band: { backgroundColor: plum, borderRadius: 14, padding: 18, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  logo: { width: 104, height: 26 }, org: { color: "#fff", fontSize: 12, fontFamily: "Helvetica-Bold", textAlign: "right" }, orgSub: { color: "#fff", opacity: 0.85, fontSize: 9, textAlign: "right" },
  kind: { fontSize: 9, fontFamily: "Helvetica-Bold", color: pink, letterSpacing: 1.2, marginTop: 22 },
  title: { fontSize: 20, fontFamily: "Helvetica-Bold", color: plum, marginTop: 3 },
  hero: { marginTop: 16, backgroundColor: cream, borderRadius: 12, padding: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heroN: { fontSize: 26, fontFamily: "Helvetica-Bold", color: plum }, heroL: { fontSize: 9, color: grey },
  th: { flexDirection: "row", borderBottomWidth: 1.2, borderColor: plum, paddingBottom: 4, marginTop: 18, fontSize: 8.5, fontFamily: "Helvetica-Bold", color: plum },
  tr: { flexDirection: "row", borderBottomWidth: 0.6, borderColor: line, paddingVertical: 4 },
  c1: { flex: 1 }, c2: { width: 80, textAlign: "right" }, c3: { width: 90, textAlign: "right" },
  sum: { marginTop: 14, alignSelf: "flex-end", width: 260 }, sr: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  total: { flexDirection: "row", justifyContent: "space-between", marginTop: 4, paddingTop: 6, borderTopWidth: 1.2, borderColor: plum },
  tt: { fontSize: 12, fontFamily: "Helvetica-Bold", color: plum }, b: { fontFamily: "Helvetica-Bold" },
  foot: { position: "absolute", bottom: 24, left: 40, right: 40, fontSize: 8, color: grey, textAlign: "center" },
});
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const month = (p: string) => `${MONTHS[Number(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}`;

export function OwnerStatementDocument(d: OwnerStatementData) {
  return (
    <Document title={`Owner statement ${d.period}`} author={d.org} creator="Rentife">
      <Page size="A4" style={s.page}>
        <View style={s.band}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={d.logoUrl} style={s.logo} />
          <View><Text style={s.org}>{d.org}</Text>{d.orgPhone && <Text style={s.orgSub}>{d.orgPhone}</Text>}</View>
        </View>
        <Text style={s.kind}>OWNER STATEMENT · {d.owner.toUpperCase()}</Text>
        <Text style={s.title}>{month(d.period)}</Text>
        <View style={s.hero}>
          <View><Text style={s.heroL}>{d.remittedRef ? `Remitted · ref ${d.remittedRef}` : "To be remitted to you"}</Text><Text style={s.heroN}>{ksh(d.remit)}</Text></View>
          <View><Text style={s.heroL}>Collected</Text><Text style={[s.b, { fontSize: 14, textAlign: "right" }]}>{ksh(d.gross)}</Text></View>
        </View>
        <View style={s.th}><Text style={s.c1}>Property</Text><Text style={s.c2}>Occupied</Text><Text style={s.c3}>Collected</Text></View>
        {d.byProperty.map((p) => <View key={p.name} style={s.tr}><Text style={s.c1}>{p.name}</Text><Text style={s.c2}>{p.occupied}/{p.units}</Text><Text style={s.c3}>{ksh(p.received)}</Text></View>)}
        <View style={s.th}><Text style={s.c1}>Expenses</Text><Text style={s.c2}>Date</Text><Text style={s.c3}>Amount</Text></View>
        {d.expenseLines.length ? d.expenseLines.map((e, i) => (
          <View key={i} style={s.tr}><Text style={s.c1}>{e.description}{e.status !== "approved" ? ` (${e.status === "pending" ? "awaiting your approval, not deducted" : "declined"})` : ""}</Text>
            <Text style={s.c2}>{e.spent_on}</Text><Text style={[s.c3, e.status !== "approved" ? { color: grey } : {}]}>{ksh(e.amount)}</Text></View>
        )) : <Text style={{ color: grey, marginTop: 6 }}>No expenses this month.</Text>}
        <View style={s.sum} wrap={false}>
          <View style={s.sr}><Text>Rent and charges collected</Text><Text style={s.b}>{ksh(d.gross)}</Text></View>
          <View style={s.sr}><Text>Management commission ({d.rateLabel})</Text><Text>− {ksh(d.commission)}</Text></View>
          <View style={s.sr}><Text>Approved expenses</Text><Text>− {ksh(d.expenses)}</Text></View>
          {d.carriedIn !== 0 && <View style={s.sr}><Text>Shortfall carried from last month</Text><Text>− {ksh(-d.carriedIn)}</Text></View>}
          <View style={s.total}><Text style={s.tt}>Net remittance</Text><Text style={s.tt}>{ksh(d.remit)}</Text></View>
          {d.carryOut < 0 && <Text style={{ marginTop: 6, color: pink }}>Expenses exceeded income: {ksh(-d.carryOut)} carries to next month.</Text>}
          {d.remittedRef && <Text style={{ marginTop: 6, color: green }}>Paid to you · reference {d.remittedRef}</Text>}
        </View>
        <Text style={s.foot} fixed>Prepared {d.generated} by {d.org} with Rentife from the rent account. Rentife does not hold or move rent; remittances are made by {d.org}.</Text>
      </Page>
    </Document>
  );
}
