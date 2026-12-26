import { emailLinkOf, pageOf, type EmailLink, type LinkToAPage } from '../email-link';

/** The page a link leads to; the test fails on a link that leads to none. */
function pageOfLink(link: EmailLink): string {
  if (link.kind === 'DAMAGED' || link.kind === 'DECLINE_INVITATION') {
    throw new Error(`A ${link.kind} link leads to no page.`);
  }
  return pageOf(link satisfies LinkToAPage);
}

/** The address a mail carries for a path, as the backend writes it: its segments after the site's name. */
const segmentsOf = (path: string) => Buffer.from(path, 'utf8').toString('base64').split('/');

const AUCTION = '6b2f96fb847646b18de6b2dc';
const PARTICIPANT = '6b2f96fc847646b18de6b337';
const STEP = '6b2f96fb847646b18de6b2f0';

describe('the links the backend writes', () => {
  test('a link as it stood in a mail of the sink: the administration view on a participant’s step', () => {
    // "A step of your auction on Oxneer waits for your confirmation", 2026-12-26.
    const inTheMail =
      'L2FkbWluL2F1Y3Rpb25zLzZiMmY5NmZiODQ3NjQ2YjE4ZGU2YjJkYy92aWV3P3BhcnRpY2lwYW50PTZiMmY5NmZjODQ3NjQ2YjE4ZGU2YjMzNyZzdGVwPTZiMmY5NmZiODQ3NjQ2YjE4ZGU2YjJmMA==';

    const link = emailLinkOf([inTheMail]);

    expect(link).toEqual({
      kind: 'AUCTION_ADMIN',
      auctionId: AUCTION,
      participantId: PARTICIPANT,
      stepId: STEP,
    });
    expect(pageOfLink(link)).toBe(
      `/admin/auctions/${AUCTION}/view?participant=${PARTICIPANT}&step=${STEP}`,
    );
  });

  test('the administration view of an auction, on no step', () => {
    const link = emailLinkOf(segmentsOf(`/admin/auctions/${AUCTION}/view`));

    expect(link).toEqual({
      kind: 'AUCTION_ADMIN',
      auctionId: AUCTION,
      participantId: null,
      stepId: null,
    });
    expect(pageOfLink(link)).toBe(`/admin/auctions/${AUCTION}/view`);
  });

  test('the auction’s page, which every auction email to a participant carries', () => {
    const link = emailLinkOf(segmentsOf(`/auctions/${AUCTION}`));

    expect(link).toEqual({ kind: 'AUCTION', auctionId: AUCTION });
    expect(pageOfLink(link)).toBe(`/auctions/${AUCTION}`);
  });

  test('accepting an invitation leads to the auction’s page with the code of the email', () => {
    const link = emailLinkOf(segmentsOf(`/auctions/invitations/${AUCTION}/482913/accept`));

    expect(link).toEqual({ kind: 'ACCEPT_INVITATION', auctionId: AUCTION, code: '482913' });
    expect(pageOfLink(link)).toBe(`/auctions/${AUCTION}?invitation=482913`);
  });

  test('declining names the address the invitation went to, and is answered where it lands', () => {
    const link = emailLinkOf(
      segmentsOf(`/auctions/invitations/${AUCTION}/indu.invitee+1@oxneer.test/482913/decline`),
    );

    expect(link).toEqual({
      kind: 'DECLINE_INVITATION',
      auctionId: AUCTION,
      emailId: 'indu.invitee+1@oxneer.test',
      code: '482913',
    });
  });
});

describe('how the segment reaches the page', () => {
  const PATH = `/auctions/${AUCTION}`;
  const whole = Buffer.from(PATH, 'utf8').toString('base64');

  test('Base64 with a slash in it arrives as several parts of the address', () => {
    // "?>" encodes to a group with "/" in it; a participant's id can do the same.
    const path = '/admin/auctions/a1/view?participant=p??>&step=s1';
    const segments = segmentsOf(path);
    expect(segments.length).toBeGreaterThan(1);

    // The odd id is not carried on, the rest of the link is read.
    expect(emailLinkOf(segments)).toEqual({
      kind: 'AUCTION_ADMIN',
      auctionId: 'a1',
      participantId: null,
      stepId: 's1',
    });
  });

  test('padding a mail program wrote as %3D is read', () => {
    const padded = Buffer.from('/auctions/abc', 'utf8').toString('base64');
    expect(padded.endsWith('=')).toBe(true);

    expect(emailLinkOf([padded.replaceAll('=', '%3D')])).toEqual({
      kind: 'AUCTION',
      auctionId: 'abc',
    });
  });

  test('padding that was cut off is not missed', () => {
    const padded = Buffer.from('/auctions/abc', 'utf8').toString('base64');

    expect(emailLinkOf([padded.replace(/=+$/, '')])).toEqual({ kind: 'AUCTION', auctionId: 'abc' });
  });

  test('the alphabet for addresses (- and _) is read too', () => {
    const path = '/admin/auctions/a1/view?participant=p??>&step=s1';
    const forAddresses = Buffer.from(path, 'utf8').toString('base64url');

    expect(emailLinkOf([forAddresses])).toMatchObject({ kind: 'AUCTION_ADMIN', auctionId: 'a1' });
  });

  test('the alphabet for addresses is read where the standard one has a plus sign', () => {
    const path = '/auctions/invitations/a1/x>>y@oxneer.test/482913/decline';
    const forAddresses = Buffer.from(path, 'utf8').toString('base64url');
    expect(forAddresses).toContain('-');

    expect(emailLinkOf([forAddresses])).toMatchObject({
      kind: 'DECLINE_INVITATION',
      emailId: 'x>>y@oxneer.test',
    });
  });

  test('an address with a letter outside ASCII is read as it was written', () => {
    const link = emailLinkOf(
      segmentsOf('/auctions/invitations/a1/rené@oxneer.test/482913/decline'),
    );

    expect(link).toMatchObject({ kind: 'DECLINE_INVITATION', emailId: 'rené@oxneer.test' });
  });

  test('a plus sign written as %2B is read', () => {
    const path = '/auctions/invitations/a1/x>>y@oxneer.test/482913/decline';
    const written = Buffer.from(path, 'utf8').toString('base64');
    expect(written).toContain('+');

    expect(emailLinkOf(written.replaceAll('+', '%2B').split('/'))).toMatchObject({
      kind: 'DECLINE_INVITATION',
      emailId: 'x>>y@oxneer.test',
    });
  });

  test('the whole link, as a control', () => {
    expect(emailLinkOf([whole])).toEqual({ kind: 'AUCTION', auctionId: AUCTION });
  });
});

describe('a link that is not the backend’s leads nowhere', () => {
  const damaged: EmailLink = { kind: 'DAMAGED' };

  test.each([
    ['no Base64 at all', ['about-us!']],
    ['an ordinary word of an address', ['pricing']],
    ['nothing', []],
    [
      'a link cut off in the middle',
      [Buffer.from(`/auctions/${AUCTION}`).toString('base64').slice(0, 9)],
    ],
    ['bytes that are no text', [Buffer.from([0x2f, 0xff, 0xfe, 0x61]).toString('base64')]],
    ['a percent sign that encodes nothing', ['%E0%A4%A']],
  ])('%s', (_what, segments) => {
    expect(emailLinkOf(segments)).toEqual(damaged);
  });

  test.each([
    ['another page of this app', '/profile'],
    ['another page of the administration', '/admin/users'],
    ['the administration view with more behind it', '/admin/auctions/a1/view/../../users'],
    ['the administration view behind something else', '/x/admin/auctions/a1/view'],
    ['the administration view of another site', '//evil.example/admin/auctions/a1/view'],
    ['an auction with more behind it', '/auctions/a1/steps'],
    ['an auction without an id', '/auctions/'],
    ['an id that climbs out of its place', '/auctions/..'],
    ['an id with a dot in it', '/auctions/a.b'],
    ['an auction’s page with a query', '/auctions/a1?next=//evil.example'],
    ['another site', '//evil.example/auctions/a1'],
    ['another site, in full', 'https://evil.example/auctions/a1'],
    ['an accept link without a code', '/auctions/invitations/a1//accept'],
    ['an accept link with a query', '/auctions/invitations/a1/482913/accept?x=1'],
    ['a decline link without an address', '/auctions/invitations/a1/482913/decline'],
    ['a decline link whose address is none', '/auctions/invitations/a1/nobody/482913/decline'],
    ['a decline link with two addresses', '/auctions/invitations/a1/a@b@c/482913/decline'],
    ['a path without its leading slash', `auctions/${AUCTION}`],
    ['a line break in the path', `/auctions/${AUCTION}\n/admin`],
  ])('%s: %s', (_what, path) => {
    expect(emailLinkOf(segmentsOf(path))).toEqual(damaged);
  });

  test('the administration view carries on only ids: anything else in its query is dropped', () => {
    const link = emailLinkOf(
      segmentsOf('/admin/auctions/a1/view?participant=p1&step=../x&tab=people&next=//evil.example'),
    );

    expect(link).toEqual({
      kind: 'AUCTION_ADMIN',
      auctionId: 'a1',
      participantId: 'p1',
      stepId: null,
    });
    expect(pageOfLink(link)).toBe('/admin/auctions/a1/view?participant=p1');
  });

  test('a step alone is carried on', () => {
    const link = emailLinkOf(segmentsOf('/admin/auctions/a1/view?step=s1'));

    expect(pageOfLink(link)).toBe('/admin/auctions/a1/view?step=s1');
  });
});
