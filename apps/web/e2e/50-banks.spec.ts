/**
 * Banks, on the real backend: a bank is added, changed and deleted at the paths without a
 * trailing slash, a name or a prefix that is taken is refused before anything is sent, and who
 * may only read gets the list and nothing to change.
 *
 * The banks are everybody's: every bank picker shows them. A test works on a bank of its own,
 * with a name and a prefix no other has, and deletes it when it ends.
 */
import { createBank, deleteBank, isApiProblem, listBanks } from '@oxneer/api';
import type { Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { refusalsTo } from './50-support';
import { expect, test } from './support/fixtures';
import { seedRole, seedStaffUser } from './support/seed/users';
import type { ApiSession } from './support/session';

const BANKS = `${ROUTES.admin}/master/banks`;
const BANKS_API = '/api/v1/master/banks';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';
const lettersOf = (count: number) =>
  Array.from({ length: count }, () => ALPHABET[Math.floor(Math.random() * 26)]).join('');

/** A name of letters and spaces only, as a bank's has to be, that no bank has. */
const uniqueBankName = (purpose: string) => `${purpose} ${lettersOf(10)}`;

/**
 * A prefix no bank has. Each test takes the prefixes of a first letter of its own, so that two
 * tests running side by side never take the same.
 */
async function freePrefix(administrator: ApiSession, firstLetter: 'Q' | 'X' | 'Z') {
  const taken = (await listBanks(administrator.api)).map((bank) => bank.ifscPrefix);
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const prefix = `${firstLetter}${lettersOf(3).toUpperCase()}`;
    if (!taken.includes(prefix)) return prefix;
  }
  throw new Error(`No free prefix that begins with ${firstLetter} was found.`);
}

async function savedBank(administrator: ApiSession, name: string) {
  return (await listBanks(administrator.api)).find((bank) => bank.name === name);
}

/** Deletes the banks a test made. One the test deleted itself is gone already. */
async function removeBanks(administrator: ApiSession, names: string[]): Promise<void> {
  const known = await listBanks(administrator.api);
  for (const bank of known.filter((candidate) => names.includes(candidate.name))) {
    await deleteBank(administrator.api, bank.id).catch((refusal: unknown) => {
      if (!isApiProblem(refusal) || refusal.status !== 404) throw refusal;
    });
  }
}

/** Every write the page sends to the banks, as "METHOD path". */
function writesOf(page: Page): string[] {
  const writes: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET' && path.startsWith(BANKS_API)) {
      writes.push(`${request.method()} ${path}`);
    }
  });
  return writes;
}

const lineOf = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Banks' }).getByRole('listitem').filter({ hasText: name });

const changing = (page: Page) => page.getByRole('button', { name: /^(Add|Edit|Delete) / });

test('a bank is added, changed and deleted; a name or a prefix another bank has is refused before anything is sent', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const [another] = await listBanks(seededAdministrator.api);
  if (!another) throw new Error('The backend has no bank to compare with.');
  const prefix = await freePrefix(seededAdministrator, 'Q');
  const bankName = uniqueBankName('Lane Journey Bank');
  const renamed = `${bankName} renamed`;
  await browseAs(seededAdministrator);
  const writes = writesOf(page);

  try {
    // The list is read at the path without a trailing slash.
    const read = page.waitForResponse((answer) =>
      new URL(answer.url()).pathname.startsWith(BANKS_API),
    );
    await page.goto(BANKS);
    expect(new URL((await read).url()).pathname).toBe(BANKS_API);
    await expect(lineOf(page, another.name).first()).toContainText(another.ifscPrefix);

    // A name and a prefix another bank has, whatever the case, and a name with a digit.
    await page.getByRole('button', { name: 'Add bank' }).click();
    const addForm = page.getByRole('dialog', { name: 'Add bank' });
    await addForm.getByLabel(/^Name/).fill(another.name.toUpperCase());
    await addForm.getByLabel(/^IFSC prefix/).fill(another.ifscPrefix.toLowerCase());
    await addForm.getByRole('button', { name: 'Add bank' }).click();
    await expect(addForm.getByText('Another bank has this name')).toBeVisible();
    await expect(addForm.getByText(`${another.name} has this prefix`)).toBeVisible();
    await addForm.getByLabel(/^Name/).fill('Bank 2');
    await addForm.getByLabel(/^IFSC prefix/).fill('ab1');
    await addForm.getByRole('button', { name: 'Add bank' }).click();
    await expect(addForm.getByText('Letters, spaces and & . ( ) - only')).toBeVisible();
    await expect(addForm.getByText('Four letters, as in HDFC')).toBeVisible();
    expect(writes).toEqual([]);

    // The prefix is typed in small letters and saved in capitals.
    await addForm.getByLabel(/^Name/).fill(bankName);
    await addForm.getByLabel(/^IFSC prefix/).fill(prefix.toLowerCase());
    await addForm.getByRole('button', { name: 'Add bank' }).click();
    await expect(page.getByText(`${bankName} added`)).toBeVisible();
    const bank = await savedBank(seededAdministrator, bankName);
    expect(bank).toMatchObject({ name: bankName, ifscPrefix: prefix });
    expect(writes).toEqual([`POST ${BANKS_API}`]);

    // Found by its prefix. A save of nothing sends nothing; a new name is saved.
    await page.getByLabel('Search banks').fill(prefix.toLowerCase());
    await expect(page.getByRole('list', { name: 'Banks' }).getByRole('listitem')).toHaveCount(1);
    await page.getByRole('button', { name: `Edit ${bankName}` }).click();
    const editForm = page.getByRole('dialog', { name: `Edit ${bankName}` });
    await expect(editForm.getByLabel(/^IFSC prefix/)).toHaveValue(prefix);
    await editForm.getByRole('button', { name: 'Save changes' }).click();
    await expect(editForm).toBeHidden();
    expect(writes).toHaveLength(1);
    await page.getByRole('button', { name: `Edit ${bankName}` }).click();
    await editForm.getByLabel(/^Name/).fill(renamed);
    await editForm.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`${renamed} saved`)).toBeVisible();
    expect(await savedBank(seededAdministrator, renamed)).toMatchObject({
      id: bank?.id,
      ifscPrefix: prefix,
    });
    expect(writes[1]).toBe(`PATCH ${BANKS_API}/${bank?.id}`);

    // A delete warns of the accounts at the bank and asks for the bank's name.
    await page.getByRole('button', { name: `Delete ${renamed}` }).click();
    const confirmation = page.getByRole('alertdialog');
    await expect(confirmation).toContainText('Delete only a bank that no saved account is at');
    const confirm = confirmation.getByRole('button', { name: 'Delete bank' });
    await expect(confirm).toBeDisabled();
    await confirmation.getByRole('textbox').fill(renamed);
    await confirm.click();
    await expect(page.getByText(`${renamed} deleted`)).toBeVisible();
    await expect(page.getByText(`Nothing matches “${prefix.toLowerCase()}”`)).toBeVisible();
    expect(await savedBank(seededAdministrator, renamed)).toBeUndefined();
  } finally {
    await removeBanks(seededAdministrator, [bankName, renamed]);
  }
});

test('who may only read banks gets the list and no way to change it', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const bank = {
    name: uniqueBankName('Lane Read Bank'),
    ifscPrefix: await freePrefix(seededAdministrator, 'X'),
  };
  await createBank(seededAdministrator.api, bank);
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_banks_reader',
    label: 'Banks reader of a test',
    permissions: [P.banks.read],
  });
  const reader = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_bankreader',
    firstName: 'Bela',
    lastName: 'Reader',
    role,
  });
  await browseAs(reader.session);
  // The page asks the backend for nothing this viewer may not have.
  const refusedToThePage = refusalsTo(page);

  try {
    await page.goto(BANKS);
    await page.getByLabel('Search banks').fill(bank.name);

    await expect(lineOf(page, bank.name)).toContainText(bank.ifscPrefix);
    await expect(changing(page)).toHaveCount(0);
    await expect(lineOf(page, bank.name).getByRole('button')).toHaveCount(0);
    expect(refusedToThePage).toEqual([]);
  } finally {
    await removeBanks(seededAdministrator, [bank.name]);
  }
});

test('an auctioneer, who does not hold the permission to read banks, has no access to the screen', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  // The backend answers the banks to every signed-in user, for the bank pickers. The screen of
  // the admin is another matter: it opens by the permission of its area.
  await expect(listBanks(auctioneer.session.api)).resolves.not.toHaveLength(0);
  await browseAs(auctioneer.session);

  await page.goto(BANKS);

  await expect(page.getByText('You don’t have access to Banks')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Banks' })).toHaveCount(0);
});
