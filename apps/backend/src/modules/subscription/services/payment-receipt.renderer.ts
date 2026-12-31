import { Receipt } from '@/modules/subscription/domain/payment-receipt';
import { Injectable } from '@nestjs/common';
import { Style, TDocumentDefinitions } from 'pdfmake/interfaces';

const INK = '#1f1a29';
const SOFT = '#6a6277';
const LINE = '#e3deea';

// One glyph for "fi" loses the "i" when the text is copied out: a name or an
// e-mail would come out wrong. The types know only features turned on.
const NO_LIGATURES = {
  liga: false,
} as unknown as Style['fontFeatures'];

const definitionOf = (receipt: Receipt): TDocumentDefinitions => ({
  info: { title: `${receipt.title} ${receipt.number}` },
  pageSize: 'A5',
  pageMargins: [40, 40, 40, 56],
  defaultStyle: {
    font: 'Roboto',
    fontSize: 10,
    color: INK,
    lineHeight: 1.25,
    fontFeatures: NO_LIGATURES,
  },
  content: [
    {
      columns: [
        { text: 'hobbyhub', fontSize: 16, bold: true },
        {
          text: receipt.number,
          alignment: 'right',
          color: SOFT,
          margin: [0, 5],
        },
      ],
    },
    { text: receipt.title, fontSize: 20, bold: true, margin: [0, 24, 0, 12] },
    {
      table: { widths: ['*'], body: [[{ text: receipt.testNotice }]] },
      layout: {
        defaultBorder: false,
        fillColor: () => '#fdf1d3',
        paddingLeft: () => 9,
        paddingRight: () => 9,
        paddingTop: () => 6,
        paddingBottom: () => 5,
      },
      margin: [0, 0, 0, 10],
    },
    {
      table: {
        widths: ['auto', '*'],
        body: receipt.rows.map(({ label, value }) => [
          { text: label, color: SOFT, noWrap: true },
          { text: value, alignment: 'right' },
        ]),
      },
      layout: {
        vLineWidth: () => 0,
        // A line between the rows, none around them.
        hLineWidth: (index, { table }) =>
          index === 0 || index === table.body.length ? 0 : 0.7,
        hLineColor: () => LINE,
        paddingLeft: () => 0,
        paddingRight: () => 0,
        paddingTop: () => 6,
        paddingBottom: () => 5,
      },
    },
    {
      columns: [
        { text: receipt.total.label },
        { text: receipt.total.value, alignment: 'right' },
      ],
      fontSize: 15,
      bold: true,
      margin: [0, 18, 0, 0],
    },
  ],
  footer: { text: receipt.footnote, color: SOFT, margin: [40, 12] },
});

type Pdfmake = typeof import('pdfmake');

/** Draws the confirmation of a payment as a PDF. */
@Injectable()
export class PaymentReceiptRenderer {
  private pdfmake: Promise<Pdfmake> | null = null;

  async render(receipt: Receipt): Promise<Buffer> {
    this.pdfmake ??= this.load();
    const pdfmake = await this.pdfmake;
    return pdfmake.createPdf(definitionOf(receipt)).getBuffer();
  }

  // Loaded with the first confirmation: few people ask for one, and Jest,
  // which cannot read the library, can still load the whole app.
  private async load(): Promise<Pdfmake> {
    const pdfmake = await import('pdfmake');
    // Roboto comes with the library and has the Czech letters.
    const fonts = await import('pdfmake/fonts/Roboto');
    pdfmake.setFonts(fonts);
    // The document carries what people typed; it may load the fonts, nothing else.
    const fontFiles: unknown[] = Object.values(fonts.Roboto);
    pdfmake.setUrlAccessPolicy(() => false);
    pdfmake.setLocalAccessPolicy((path) => fontFiles.includes(path));
    return pdfmake;
  }
}
