const KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const ROOT = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

export const dbReady = Boolean(KEY && PROJECT);

export type Entry = {
  name: string;
  phone: string;
  email: string;
  grade: string;
  school: string;
  competition: string;
  notes: string;
};

export type Registration = Entry & { id: string; createdAt: string };

async function call(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export async function saveRegistration(entry: Entry) {
  const fields = Object.fromEntries(Object.entries(entry).map(([k, v]) => [k, { stringValue: v }]));
  await call(`${ROOT}/registrations?key=${KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields }),
  });
}

export async function signIn(email: string, password: string): Promise<string> {
  const data = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  return data.idToken;
}

type Doc = { name: string; createTime: string; fields: Record<string, { stringValue?: string }> };

export async function listRegistrations(token: string): Promise<Registration[]> {
  const all: Registration[] = [];
  let page = "";
  do {
    const data = await call(`${ROOT}/registrations?pageSize=300${page && `&pageToken=${page}`}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    for (const doc of (data.documents ?? []) as Doc[]) {
      const value = (key: string) => doc.fields[key]?.stringValue ?? "";
      all.push({
        id: doc.name.split("/").pop()!,
        createdAt: doc.createTime,
        name: value("name"),
        phone: value("phone"),
        email: value("email"),
        grade: value("grade"),
        school: value("school"),
        competition: value("competition"),
        notes: value("notes"),
      });
    }
    page = data.nextPageToken ?? "";
  } while (page);
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function removeRegistration(token: string, id: string) {
  await call(`${ROOT}/registrations/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
}
