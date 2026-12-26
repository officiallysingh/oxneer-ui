/**
 * States, cities and areas, on the real backend: each level is added, changed and deleted, the
 * lists of all cities and of all areas are searched by the backend with `phrases` and read a page
 * at a time, and who may only read gets the lists and nothing to change.
 *
 * The states are everybody's: every address field shows them. A test works in a state of its
 * own, with a code and a name no other has, and deletes it, with all in it, when it ends.
 */
import {
  createArea,
  createCity,
  createState,
  deleteState,
  isApiProblem,
  listAreasOfCity,
  listCitiesOfState,
  listStates,
} from '@oxneer/api';
import type { Page } from '@playwright/test';

import { P } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';
import { refusalsTo } from './50-support';
import { expect, test } from './support/fixtures';
import { seedRole, seedStaffUser } from './support/seed/users';
import type { ApiSession } from './support/session';

const MASTER = `${ROUTES.admin}/master`;
const MASTER_API = '/api/v1/master';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';
const lettersOf = (count: number) =>
  Array.from({ length: count }, () => ALPHABET[Math.floor(Math.random() * 26)]).join('');

/** A name of letters and spaces only, as a state's has to be, that nothing else has. */
const uniqueWords = (purpose: string) => `${purpose} ${lettersOf(10)}`;

/** The first letters of the codes the tests take: no real state's code begins with one of them. */
type FirstLetter = 'Q' | 'V' | 'X' | 'Y' | 'Z';

/**
 * A code no state has. Each test takes the codes of a first letter of its own, so that two tests
 * running side by side never take the same.
 */
async function freeCode(administrator: ApiSession, firstLetter: FirstLetter): Promise<string> {
  const taken = (await listStates(administrator.api)).map((state) => state.code);
  const free = [...ALPHABET.toUpperCase()]
    .map((second) => `${firstLetter}${second}`)
    .filter((code) => !taken.includes(code));
  const code = free[Math.floor(Math.random() * free.length)];
  if (!code) throw new Error(`Every code that begins with ${firstLetter} is taken.`);
  return code;
}

/** What the backend answered for a creation: the id of the new record. */
function idOf(created: { id?: string }, what: string): string {
  if (!created.id) throw new Error(`The backend answered no id for the new ${what}.`);
  return created.id;
}

/** A state of this test, with a city and an area in the city, made through the API. */
async function newPlace(administrator: ApiSession, firstLetter: FirstLetter) {
  const state = {
    code: await freeCode(administrator, firstLetter),
    name: uniqueWords('Lane State'),
  };
  const stateId = idOf(await createState(administrator.api, { ...state, isUT: false }), 'state');
  const city = { name: uniqueWords('Lanecity') };
  const cityId = idOf(await createCity(administrator.api, stateId, city), 'city');
  const area = {
    name: uniqueWords('Lanearea'),
    pinCode: `99${1000 + Math.floor(Math.random() * 9000)}`,
  };
  const areaId = idOf(
    await createArea(administrator.api, cityId, { ...area, latitude: 18.5, longitude: 73.8 }),
    'area',
  );
  return {
    state: { id: stateId, ...state },
    city: { id: cityId, ...city },
    area: { id: areaId, ...area },
  };
}

/** Deletes the states a test made, with their cities and areas. One the test deleted itself is gone already. */
async function removeStates(administrator: ApiSession, names: string[]): Promise<void> {
  const known = await listStates(administrator.api);
  for (const state of known.filter((candidate) => names.includes(candidate.name ?? ''))) {
    await deleteState(administrator.api, state.id ?? '').catch((refusal: unknown) => {
      if (!isApiProblem(refusal) || refusal.status !== 404) throw refusal;
    });
  }
}

async function savedState(administrator: ApiSession, name: string) {
  return (await listStates(administrator.api)).find((state) => state.name === name);
}

/** Every write the page sends to the master data, as "METHOD path". */
function writesOf(page: Page): string[] {
  const writes: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() !== 'GET' && path.startsWith(MASTER_API)) {
      writes.push(`${request.method()} ${path}`);
    }
  });
  return writes;
}

/** The button of a row that opens it: it begins with the row's name. */
const toggleOf = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}`) });

const dialogOf = (page: Page, title: string) => page.getByRole('dialog', { name: title });

/** The line of an area, wherever it shows: under its city, or in the list of all areas. */
const areaLine = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ hasText: name }).last();

const changing = (page: Page) => page.getByRole('button', { name: /^(Add|Edit|Delete) / });

/** The States screen with only the state of that code, opened onto its cities. */
async function openState(page: Page, state: { code: string; name: string }): Promise<void> {
  await page.goto(`${MASTER}/states`);
  await page.getByLabel('Search states').fill(state.code);
  await toggleOf(page, state.name).click();
}

async function confirmDelete(page: Page, saying: string): Promise<void> {
  const confirmation = page.getByRole('alertdialog');
  await expect(confirmation).toContainText(saying);
  await confirmation.getByRole('button', { name: 'Delete' }).click();
}

test('a state, a city in it and an area in the city are added; what the backend refuses is said before anything is sent', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const code = await freeCode(seededAdministrator, 'Q');
  const stateName = uniqueWords('Lane Added State');
  const cityName = uniqueWords('Lanecity Added');
  const areaName = uniqueWords('Lanearea Added');
  await browseAs(seededAdministrator);
  const writes = writesOf(page);

  try {
    // A state: a code another state has and a name with a digit are refused by the form.
    await page.goto(`${MASTER}/states`);
    await page.getByRole('button', { name: 'Add state' }).click();
    const stateForm = dialogOf(page, 'Add state');
    await stateForm.getByLabel(/^Code/).fill('mh');
    await stateForm.getByLabel(/^Name/).fill('Lane 2');
    await stateForm.getByRole('button', { name: 'Add state' }).click();
    await expect(stateForm.getByText('Maharashtra has this code')).toBeVisible();
    await expect(stateForm.getByText('Letters and spaces only')).toBeVisible();
    expect(writes).toEqual([]);

    // The code is typed in small letters and saved in capitals.
    await stateForm.getByLabel(/^Code/).fill(code.toLowerCase());
    await stateForm.getByLabel(/^Name/).fill(stateName);
    await stateForm.getByRole('switch', { name: 'Union territory' }).click();
    await stateForm.getByRole('button', { name: 'Add state' }).click();
    await expect(page.getByText(`${stateName} added`)).toBeVisible();
    const state = await savedState(seededAdministrator, stateName);
    expect(state).toMatchObject({ code, name: stateName, isUT: true });

    // A city in it: the state is the one of the row, and the state opens onto the new city.
    await page.getByLabel('Search states').fill(code);
    await page.getByRole('button', { name: `Add a city to ${stateName}` }).click();
    const cityForm = dialogOf(page, 'Add city');
    await expect(cityForm.getByLabel(/^State/)).toContainText(stateName);
    await cityForm.getByLabel(/^Name/).fill('City #1');
    await cityForm.getByRole('button', { name: 'Add city' }).click();
    await expect(cityForm.getByText('Letters, digits, spaces and . , & ( ) - only')).toBeVisible();
    await cityForm.getByLabel(/^Name/).fill(cityName);
    await cityForm.getByRole('button', { name: 'Add city' }).click();
    await expect(page.getByText(`${cityName} added`)).toBeVisible();
    await expect(toggleOf(page, cityName)).toBeVisible();

    // The backend would take a second city of that name in the state; the form asks first.
    await page.getByRole('button', { name: `Add a city to ${stateName}` }).click();
    await cityForm.getByLabel(/^Name/).fill(cityName.toUpperCase());
    await cityForm.getByRole('button', { name: 'Add city' }).click();
    await expect(cityForm.getByText('This state has a city of this name')).toBeVisible();
    await cityForm.getByRole('button', { name: 'Cancel' }).click();
    const cities = await listCitiesOfState(seededAdministrator.api, state?.id ?? '');
    expect(cities.map((city) => city.name)).toEqual([cityName]);

    // An area in the city: a PIN code that begins with 0 is refused, a space in one is dropped.
    await page.getByRole('button', { name: `Add an area to ${cityName}` }).click();
    const areaForm = dialogOf(page, 'Add area');
    await expect(areaForm.getByLabel(/^State/)).toContainText(stateName);
    await expect(areaForm.getByLabel(/^City/)).toContainText(cityName);
    await areaForm.getByLabel(/^Name/).fill(areaName);
    await areaForm.getByLabel(/^PIN code/).fill('012345');
    await areaForm.getByRole('button', { name: 'Add area' }).click();
    await expect(areaForm.getByText('Six digits, the first not 0')).toBeVisible();
    await areaForm.getByLabel(/^PIN code/).fill('990 123');
    await areaForm.getByRole('button', { name: 'Add area' }).click();
    await expect(page.getByText(`${areaName} added`)).toBeVisible();
    // The city opened onto its new area.
    await expect(areaLine(page, areaName)).toContainText('990123');
    const areas = await listAreasOfCity(seededAdministrator.api, cities[0]?.id ?? '');
    expect(areas).toMatchObject([{ name: areaName, pinCode: '990123' }]);

    expect(writes).toEqual([
      `POST ${MASTER_API}/states`,
      `POST ${MASTER_API}/states/${state?.id}/cities`,
      `POST ${MASTER_API}/cities/${cities[0]?.id}/areas`,
    ]);
  } finally {
    await removeStates(seededAdministrator, [stateName]);
  }
});

test('an area, its city and their state are changed and deleted from the tree of States', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const place = await newPlace(seededAdministrator, 'X');
  const renamed = {
    state: `${place.state.name} renamed`,
    city: `${place.city.name} renamed`,
    area: `${place.area.name} renamed`,
  };
  await browseAs(seededAdministrator);
  const writes = writesOf(page);

  try {
    await openState(page, place.state);
    await toggleOf(page, place.city.name).click();
    await expect(areaLine(page, place.area.name)).toContainText(place.area.pinCode);

    // The area: another name and PIN code; its coordinates stay.
    await page.getByRole('button', { name: `Edit ${place.area.name}` }).click();
    const areaForm = dialogOf(page, `Edit ${place.area.name}`);
    await expect(areaForm.getByLabel(/^PIN code/)).toHaveValue(place.area.pinCode);
    await areaForm.getByLabel(/^Name/).fill(renamed.area);
    await areaForm.getByLabel(/^PIN code/).fill('990456');
    await areaForm.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`${renamed.area} saved`)).toBeVisible();
    expect(await listAreasOfCity(seededAdministrator.api, place.city.id)).toMatchObject([
      { name: renamed.area, pinCode: '990456', latitude: 18.5, longitude: 73.8 },
    ]);

    // The city.
    await page.getByRole('button', { name: `Edit ${place.city.name}` }).click();
    const cityForm = dialogOf(page, `Edit ${place.city.name}`);
    await cityForm.getByLabel(/^Name/).fill(renamed.city);
    await cityForm.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`${renamed.city} saved`)).toBeVisible();
    expect(await listCitiesOfState(seededAdministrator.api, place.state.id)).toMatchObject([
      { id: place.city.id, name: renamed.city },
    ]);

    // The state: a save of nothing sends nothing; then a name, and a union territory.
    await page.getByRole('button', { name: `Edit ${place.state.name}` }).click();
    const stateForm = dialogOf(page, `Edit ${place.state.name}`);
    const writesBefore = writes.length;
    await stateForm.getByRole('button', { name: 'Save changes' }).click();
    await expect(stateForm).toBeHidden();
    expect(writes).toHaveLength(writesBefore);
    await page.getByRole('button', { name: `Edit ${place.state.name}` }).click();
    await stateForm.getByLabel(/^Name/).fill(renamed.state);
    await stateForm.getByRole('switch', { name: 'Union territory' }).click();
    await stateForm.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`${renamed.state} saved`)).toBeVisible();
    expect(await savedState(seededAdministrator, renamed.state)).toMatchObject({
      id: place.state.id,
      code: place.state.code,
      isUT: true,
    });

    // Each delete says what goes with it.
    await page.getByRole('button', { name: `Delete ${renamed.area}` }).click();
    await confirmDelete(page, `${renamed.area} is deleted for good.`);
    await expect(page.getByText(`${renamed.area} deleted`)).toBeVisible();
    await expect(page.getByText('No areas yet.')).toBeVisible();
    expect(await listAreasOfCity(seededAdministrator.api, place.city.id)).toEqual([]);

    await page.getByRole('button', { name: `Delete ${renamed.city}` }).click();
    await confirmDelete(page, `${renamed.city} is deleted for good, with all its areas.`);
    await expect(page.getByText(`${renamed.city} deleted`)).toBeVisible();
    await expect(page.getByText('No cities yet.')).toBeVisible();
    expect(await listCitiesOfState(seededAdministrator.api, place.state.id)).toEqual([]);

    await page.getByRole('button', { name: `Delete ${renamed.state}` }).click();
    await confirmDelete(
      page,
      `${renamed.state} is deleted for good, with all its cities and their areas.`,
    );
    await expect(page.getByText(`${renamed.state} deleted`)).toBeVisible();
    // By its own name: the two letters of its code are also in the random names of other tests.
    await page.getByLabel('Search states').fill(renamed.state);
    await expect(page.getByText(`Nothing matches “${renamed.state}”`)).toBeVisible();
    expect(await savedState(seededAdministrator, renamed.state)).toBeUndefined();
  } finally {
    await removeStates(seededAdministrator, [place.state.name, renamed.state]);
  }
});

test('the list of all cities is searched by the backend with phrases; a city opens onto its areas, moves to another state and is deleted with them', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const place = await newPlace(seededAdministrator, 'Z');
  const other = {
    code: await freeCode(seededAdministrator, 'Z'),
    name: uniqueWords('Lane Other State'),
  };
  const otherId = idOf(await createState(seededAdministrator.api, other), 'state');
  const [firstWord, secondWord] = place.city.name.split(' ');
  await browseAs(seededAdministrator);

  try {
    // Each word typed is a phrase of its own, in whatever order; the old `searchText` is not sent.
    await page.goto(`${MASTER}/cities`);
    const searched = page.waitForRequest((request) => {
      const asked = new URL(request.url());
      return (
        asked.pathname === `${MASTER_API}/cities` &&
        asked.searchParams.getAll('phrases').length === 2
      );
    });
    await page.getByLabel('Search cities').fill(`${secondWord} ${firstWord}`);
    const asked = new URL((await searched).url()).searchParams;
    expect(asked.getAll('phrases')).toEqual([secondWord, firstWord]);
    expect(asked.get('searchText')).toBeNull();
    const cities = page.getByRole('list', { name: 'Cities' });
    await expect(cities.getByRole('button', { name: /^Lanecity/ })).toHaveCount(1);
    await expect(toggleOf(page, place.city.name)).toContainText(place.state.name);

    // Its areas are read when it opens.
    await toggleOf(page, place.city.name).click();
    await expect(areaLine(page, place.area.name)).toContainText(place.area.pinCode);
    await expect(toggleOf(page, place.city.name)).toContainText('1 area');

    // Another state moves it, with its areas.
    await page.getByRole('button', { name: `Edit ${place.city.name}` }).click();
    const cityForm = dialogOf(page, `Edit ${place.city.name}`);
    await cityForm.getByLabel(/^State/).click();
    await page.getByRole('option', { name: other.name }).click();
    await cityForm.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`${place.city.name} saved`)).toBeVisible();
    await expect(toggleOf(page, place.city.name)).toContainText(other.name);
    expect(await listCitiesOfState(seededAdministrator.api, otherId)).toMatchObject([
      { id: place.city.id },
    ]);
    expect(await listAreasOfCity(seededAdministrator.api, place.city.id)).toHaveLength(1);

    await page.getByRole('button', { name: `Delete ${place.city.name}` }).click();
    await confirmDelete(page, `${place.city.name} is deleted for good, with all its areas.`);
    await expect(page.getByText(`${place.city.name} deleted`)).toBeVisible();
    await expect(page.getByText('Nothing matches')).toBeVisible();
    expect(await listCitiesOfState(seededAdministrator.api, otherId)).toEqual([]);
    expect(await listAreasOfCity(seededAdministrator.api, place.city.id)).toEqual([]);
  } finally {
    await removeStates(seededAdministrator, [place.state.name, other.name]);
  }
});

test('the list of all areas is searched by name and by PIN code; an area moves to another city and is deleted', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const place = await newPlace(seededAdministrator, 'V');
  const otherCity = { name: uniqueWords('Lanecity Other') };
  const otherCityId = idOf(
    await createCity(seededAdministrator.api, place.state.id, otherCity),
    'city',
  );
  await browseAs(seededAdministrator);

  try {
    await page.goto(`${MASTER}/areas`);
    const areas = page.getByRole('list', { name: 'Areas' });
    const line = areas.getByRole('listitem').filter({ hasText: place.area.name });

    // By its PIN code, then by the words of its name: the line says where the area lies.
    await page.getByLabel('Search areas').fill(place.area.pinCode);
    await expect(line).toContainText(`${place.city.name}, ${place.state.name}`);
    await page.getByLabel('Search areas').fill(place.area.name);
    await expect(areas.getByRole('listitem')).toHaveCount(1);
    await expect(line).toContainText(place.area.pinCode);

    // Another city of the state moves it there.
    await page.getByRole('button', { name: `Edit ${place.area.name}` }).click();
    const areaForm = dialogOf(page, `Edit ${place.area.name}`);
    await expect(areaForm.getByLabel(/^City/)).toContainText(place.city.name);
    await areaForm.getByLabel(/^City/).click();
    await page.getByRole('option', { name: otherCity.name }).click();
    await areaForm.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`${place.area.name} saved`)).toBeVisible();
    expect(await listAreasOfCity(seededAdministrator.api, otherCityId)).toMatchObject([
      { id: place.area.id, pinCode: place.area.pinCode },
    ]);
    await expect(line).toContainText(`${otherCity.name}, ${place.state.name}`);

    await page.getByRole('button', { name: `Delete ${place.area.name}` }).click();
    await confirmDelete(page, `${place.area.name} is deleted for good.`);
    await expect(page.getByText(`${place.area.name} deleted`)).toBeVisible();
    await expect(page.getByText('Nothing matches')).toBeVisible();
    expect(await listAreasOfCity(seededAdministrator.api, otherCityId)).toEqual([]);
  } finally {
    await removeStates(seededAdministrator, [place.state.name]);
  }
});

test('the areas are read a page at a time, and the areas of a large city come in steps', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  await browseAs(seededAdministrator);

  await page.goto(`${MASTER}/areas`);
  const areas = page.getByRole('list', { name: 'Areas' });
  await expect(areas.getByRole('listitem')).toHaveCount(20);
  const firstOfThePage = await areas.getByRole('listitem').first().innerText();
  const turned = page.waitForRequest(
    (request) => new URL(request.url()).searchParams.get('page') === '1',
  );
  await page.getByRole('button', { name: 'Next page' }).click();
  expect(new URL((await turned).url()).pathname).toBe(`${MASTER_API}/areas`);
  await expect(areas.getByRole('listitem').first()).not.toHaveText(firstOfThePage);
  await expect(areas.getByRole('listitem')).toHaveCount(20);

  // Pune has some hundreds of areas: fifty show, the next come when asked for, and they can be narrowed.
  await page.goto(`${MASTER}/cities`);
  await page.getByLabel('Search cities').fill('Pune');
  await toggleOf(page, 'Pune').click();
  const ofPune = page.getByRole('list', { name: 'Cities' }).getByRole('list');
  await expect(ofPune.getByRole('listitem')).toHaveCount(50);
  await page.getByRole('button', { name: /^Show 50 more of/ }).click();
  await expect(ofPune.getByRole('listitem')).toHaveCount(100);
  await page.getByLabel('Narrow the areas of Pune').fill('411032');
  await expect(ofPune.getByRole('listitem').first()).toContainText('411032');
  await expect(page.getByRole('button', { name: /^Show \d+ more of/ })).toHaveCount(0);
});

test('who may only read locations gets the three lists and no way to change them', async ({
  page,
  browseAs,
  seededAdministrator,
}) => {
  const place = await newPlace(seededAdministrator, 'Y');
  const role = await seedRole(seededAdministrator, {
    namePrefix: 'test_locations_reader',
    label: 'Locations reader of a test',
    permissions: [P.locations.read],
  });
  const reader = await seedStaffUser(seededAdministrator, {
    namePrefix: 'e2e_locreader',
    firstName: 'Lena',
    lastName: 'Reader',
    role,
  });
  await browseAs(reader.session);
  // The pages ask the backend for nothing this viewer may not have.
  const refusedToThePage = refusalsTo(page);

  try {
    await openState(page, place.state);
    await toggleOf(page, place.city.name).click();
    await expect(areaLine(page, place.area.name)).toContainText(place.area.pinCode);
    await expect(changing(page)).toHaveCount(0);

    await page.goto(`${MASTER}/cities`);
    await page.getByLabel('Search cities').fill(place.city.name);
    await expect(toggleOf(page, place.city.name)).toContainText(place.state.name);
    await expect(changing(page)).toHaveCount(0);

    await page.goto(`${MASTER}/areas`);
    await page.getByLabel('Search areas').fill(place.area.name);
    await expect(areaLine(page, place.area.name)).toContainText(
      `${place.city.name}, ${place.state.name}`,
    );
    await expect(changing(page)).toHaveCount(0);
    expect(refusedToThePage).toEqual([]);
  } finally {
    await removeStates(seededAdministrator, [place.state.name]);
  }
});

test('an auctioneer, who does not hold the permission to read locations, has no access to the three screens', async ({
  page,
  browseAs,
  seed,
}) => {
  const auctioneer = await seed.auctioneer();
  // The backend answers the states to every signed-in user, for the address fields. The screens
  // of the admin are another matter: they open by the permission of their area.
  await expect(listStates(auctioneer.session.api)).resolves.not.toHaveLength(0);
  await browseAs(auctioneer.session);

  for (const screen of ['States', 'Cities', 'Areas']) {
    await page.goto(`${MASTER}/${screen.toLowerCase()}`);
    await expect(page.getByText(`You don’t have access to ${screen}`)).toBeVisible();
    await expect(page.getByRole('list', { name: screen })).toHaveCount(0);
  }
});
