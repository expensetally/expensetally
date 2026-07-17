export const postmarkSample = {
  From: 'sender@example.com',
  FromFull: {
    Email: 'Sender@Example.com',
    Name: 'Sender Name',
  },
  OriginalRecipient: 'u-ABC123@in.expensetally.com',
  ToFull: [
    {
      Email: 'u-ABC123@in.expensetally.com',
      Name: 'User',
    },
  ],
  Subject: 'Expense Receipt',
  HtmlBody: '<p>Here is your receipt</p>',
  TextBody: 'Here is your receipt',
  Attachments: [
    {
      Name: 'receipt.jpg',
      ContentType: 'image/jpeg',
      Content: 'YQ==', // 1-char base64: 'a'
      ContentID: null,
    },
    {
      Name: 'invoice.pdf',
      ContentType: 'application/pdf',
      Content: 'YQ==',
      ContentID: null,
    },
    {
      Name: 'inline-image.png',
      ContentType: 'image/png',
      Content: 'YQ==',
      ContentID: 'inline-12345',
    },
  ],
}
