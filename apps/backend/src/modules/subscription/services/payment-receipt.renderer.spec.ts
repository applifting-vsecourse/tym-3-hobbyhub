import { PaymentReceiptRenderer } from './payment-receipt.renderer';

// The fonts of pdfmake are read by ES modules, which Node loads and Jest does
// not. Loaded by Node itself, the test draws the real document.
// A function, because Jest lifts the mocks above any constant.
function mockLoad(name: string): unknown {
  return process.getBuiltinModule('node:module').createRequire(__filename)(
    name,
  );
}
jest.mock('pdfmake', () => mockLoad('pdfmake'));
jest.mock('pdfmake/fonts/Roboto', () => mockLoad('pdfmake/fonts/Roboto'));

describe('PaymentReceiptRenderer', () => {
  it('draws a PDF', async () => {
    const pdf = await new PaymentReceiptRenderer().render({
      number: 'HH-2026-7K3F9Q',
      title: 'Potvrzení o platbě',
      testNotice: 'Testovací platba. Ve skutečnosti se nic nestrhlo.',
      rows: [
        { label: 'Na jméno', value: 'Žofie Příkladná' },
        { label: 'Za co', value: 'Topování akce Příliš žluťoučký kůň' },
      ],
      total: { label: 'Zaplaceno', value: '99 Kč' },
      footnote: 'Tohle není daňový doklad.',
      fileName: 'hobbyhub-potvrzeni-HH-2026-7K3F9Q.pdf',
    });

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    // The Czech letters come from the font inside, so it is no empty page.
    expect(pdf.length).toBeGreaterThan(5_000);
  });
});
