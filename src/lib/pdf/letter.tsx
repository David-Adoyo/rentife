import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { ksh, dateKE } from "@/lib/money";
import type { Party } from "./billing";

/** Rent history letter (masterplan §7.14): tenancy dates and on-time record for the last 12 months; QR-verifiable. */
export type LetterData = {
  party: Party; issued: string; code: string; verifyUrl: string; qr: string;
  summary: { start: string; end: string | null; rent: number; charged: number; onTime: number; late: number; avgDaysLate: number; unpaid: number };
  months: { period: string; due: string; amount: number; paidOn: string | null; status: string }[];
};
const plum = "#4a2052", pink = "#b0236c", grey = "#6b5c68", cream = "#f5f1f0", line = "#e6dde3", green = "#1e7a4f", red = "#b3261e";
const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10.5, color: "#1a1219", fontFamily: "Helvetica", lineHeight: 1.45 },
  band: { backgroundColor: plum, borderRadius: 14, padding: 18, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  logo: { width: 104, height: 26 }, org: { color: "#fff", fontSize: 12, fontFamily: "Helvetica-Bold", textAlign: "right" },
  kind: { fontSize: 9, fontFamily: "Helvetica-Bold", color: pink, letterSpacing: 1.2, marginTop: 22 },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold", color: plum, marginTop: 3 },
  p: { marginTop: 10 }, b: { fontFamily: "Helvetica-Bold" },
  stats: { flexDirection: "row", gap: 10, marginTop: 14 },
  stat: { flex: 1, backgroundColor: cream, borderRadius: 10, padding: 10 },
  statN: { fontSize: 18, fontFamily: "Helvetica-Bold", color: plum }, statL: { fontSize: 8.5, color: grey },
  th: { flexDirection: "row", borderBottomWidth: 1.2, borderColor: plum, paddingBottom: 4, marginTop: 16, fontSize: 8.5, fontFamily: "Helvetica-Bold", color: plum },
  tr: { flexDirection: "row", borderBottomWidth: 0.6, borderColor: line, paddingVertical: 3.5, fontSize: 9.5 },
  c1: { flex: 1 }, c2: { width: 80 }, c3: { width: 80 }, c4: { width: 90, textAlign: "right" },
  verify: { marginTop: 20, flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1.2, borderColor: plum, borderRadius: 10, padding: 12 },
  qr: { width: 70, height: 70 }, foot: { position: "absolute", bottom: 24, left: 40, right: 40, fontSize: 8, color: grey, textAlign: "center" },
});
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const month = (p: string) => `${MONTHS[Number(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}`;

export function LetterDocument(d: LetterData) {
  const x = d.summary;
  return (
    <Document title="Rent history letter" author={d.party.org} creator="Rentife">
      <Page size="A4" style={s.page}>
        <View style={s.band}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={d.party.logoUrl} style={s.logo} />
          <Text style={s.org}>{d.party.org}</Text>
        </View>
        <Text style={s.kind}>RENT HISTORY LETTER · {dateKE(d.issued)}</Text>
        <Text style={s.title}>To whom it may concern</Text>
        <Text style={s.p}>
          This letter confirms that <Text style={s.b}>{d.party.tenant}</Text> {x.end ? "rented" : "rents"} unit <Text style={s.b}>{d.party.unitCode}</Text> ({d.party.unitLabel}) at {d.party.property} from {dateKE(x.start)}{x.end ? ` to ${dateKE(x.end)}` : " to date"}, at a monthly rent of {ksh(x.rent)}.
        </Text>
        <Text style={s.p}>The record below is taken from the rent account kept for {d.party.org} in Rentife and covers the last 12 months.</Text>
        <View style={s.stats}>
          <View style={s.stat}><Text style={s.statN}>{x.onTime}/{x.charged}</Text><Text style={s.statL}>months paid on or before the due date</Text></View>
          <View style={s.stat}><Text style={s.statN}>{x.late}</Text><Text style={s.statL}>paid late{x.late ? ` (on average ${x.avgDaysLate} days)` : ""}</Text></View>
          <View style={s.stat}><Text style={s.statN}>{x.unpaid}</Text><Text style={s.statL}>not yet fully paid</Text></View>
        </View>
        <View style={s.th}><Text style={s.c1}>Month</Text><Text style={s.c2}>Due</Text><Text style={s.c3}>Paid</Text><Text style={s.c4}>Rent</Text></View>
        {d.months.map((m) => (
          <View key={m.period} style={s.tr} wrap={false}>
            <Text style={s.c1}>{month(m.period)}</Text><Text style={s.c2}>{dateKE(m.due)}</Text>
            <Text style={[s.c3, { color: !m.paidOn ? red : m.paidOn <= m.due ? green : "#8a5c0f" }]}>{m.paidOn ? dateKE(m.paidOn) : m.status === "waived" ? "Waived" : "Not yet"}</Text>
            <Text style={s.c4}>{ksh(m.amount)}</Text>
          </View>
        ))}
        {!d.months.length && <Text style={[s.p, { color: grey }]}>No rent has fallen due yet in this period.</Text>}
        <View style={s.verify} wrap={false}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={d.qr} style={s.qr} />
          <View style={{ flex: 1 }}>
            <Text style={s.b}>Check this letter is genuine</Text>
            <Text style={{ color: grey, marginTop: 2 }}>Scan the code or visit {d.verifyUrl.replace(/^https?:\/\//, "")}. Code {d.code}.</Text>
          </View>
        </View>
        <Text style={s.foot} fixed>Issued for {d.party.org} by Rentife from the landlord’s rent records. {d.party.orgPhone ? `Landlord contact: ${d.party.orgPhone}.` : ""}</Text>
      </Page>
    </Document>
  );
}
