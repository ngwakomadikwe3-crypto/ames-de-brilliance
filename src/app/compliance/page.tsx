import LegalPage, { type LegalSection } from "@/components/LegalPage";

export const metadata = { title: "Our Standards \u00b7 HOUSEofAMES" };

const SECTIONS: LegalSection[] = [
  {"title": "A jewellery house", "text": ["HOUSEofAMES sells custom jewellery online: you order from us, you pay us, and we answer to you for the piece. The pieces, their metals and their stones are made and supplied by the jewellery company we work with. We are not a diamond dealer and do not buy, sell, import or export rough diamonds."]},
  {"title": "Honest descriptions", "text": ["Your quote states the metal and its purity, and the type, size and quality of each main stone. If a stone has been treated, or has a laboratory report, we tell you before you decide."]},
  {"title": "Checks on an order", "text": ["For some orders we may ask who you are or how you will pay, to prevent fraud and to meet the law. We ask only for what is needed and handle it as our Privacy Policy describes. We decline orders that we believe involve crime or sanctions."]},
  {"title": "Contact", "contact": true, "text": ["Questions about a piece, its materials or an order:"]},
];

export default function StandardsPage() {
  return <LegalPage title="Our Standards" intro="How HOUSEofAMES works, in plain words." sections={SECTIONS} />;
}
