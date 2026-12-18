import AppAccountShell from "@/components/AppAccountShell";

export default function LegalPage() {
  return (
    <AppAccountShell title="Legal &amp; Compliance">
      <div className="ames-editorial-copy">
        <p className="ames-editorial-intro">
          HOUSEofAMES, Republic of Botswana
        </p>

        <div className="space-y-8">
          <section>
            <h2 >Kimberley Process</h2>
            <p >
              Rough diamond exports are subject to the Kimberley Process Certification Scheme (KPCS)
              and to Botswana&apos;s diamond trading regulations.
            </p>
          </section>

          <section>
            <h2 >Terms of Use</h2>
            <p >
              Prices displayed are indicative and subject to confirmation by the desk.
              Reservations are confirmed only after written acknowledgement.
              All transactions are governed by the laws of the Republic of Botswana.
            </p>
          </section>

          <section>
            <h2 >Privacy</h2>
            <p >
              We collect only the information necessary to fulfil your enquiry.
              We do not sell or share personal data with third parties.
              Contact details are used solely for communication regarding your transaction.
            </p>
          </section>

          <section>
            <h2 >Contact</h2>
            <div >
              <p><strong >HOUSEofAMES</strong></p>
              <p>Republic of Botswana</p>
              <p>WhatsApp: +267 72 839 152</p>
            </div>
          </section>
        </div>
      </div>
    </AppAccountShell>
  );
}
