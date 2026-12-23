import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hash } from "bcryptjs";

type User = {
  id: number;
  email: string;
  fullName: string;
  password: string | null;
  role: string;
  verified: Date | null;
};
type Code = { userId: number; code: string; createdAt: Date };

const { db, prisma, mail } = vi.hoisted(() => {
  const db = { users: [] as User[], codes: [] as Code[] };
  const findUser = async ({ where }: any) => {
    const email = where.email?.equals ?? where.email;
    const user = db.users.find((u) => u.id === where.id || u.email === email);
    if (!user) return null;
    const verificationCode =
      db.codes.find((c) => c.userId === user.id) ?? null;
    return { ...user, verificationCode };
  };
  const dropCode = async ({ where }: any) => {
    db.codes = db.codes.filter((c) => c.userId !== where.userId);
  };
  const prisma = {
    user: {
      findUnique: findUser,
      findFirst: findUser,
      create: async ({ data }: any) => {
        const user = { id: db.users.length + 1, verified: null, ...data };
        db.users.push(user);
        return user;
      },
      update: async ({ where, data }: any) =>
        Object.assign(db.users.find((u) => u.id === where.id)!, data),
    },
    verificationCode: {
      findUnique: async ({ where }: any) =>
        db.codes.find((c) => c.userId === where.userId) ?? null,
      upsert: async ({ where, create, update }: any) => {
        const code = db.codes.find((c) => c.userId === where.userId);
        if (code) Object.assign(code, update);
        else db.codes.push({ createdAt: new Date(), ...create });
      },
      updateMany: async ({ where, data }: any) => {
        const code = db.codes.find(
          (c) =>
            c.userId === where.userId &&
            c.createdAt.getTime() === where.createdAt.getTime(),
        );
        if (code) Object.assign(code, data);
        return { count: code ? 1 : 0 };
      },
      delete: dropCode,
      deleteMany: dropCode,
    },
    $transaction: (steps: Promise<unknown>[]) => Promise.all(steps),
  };
  const mail = {
    sendPasswordCodeEmail: vi.fn(
      async (_to: string, _code: string, _ttl: number, _purpose: string) => {},
    ),
    sendPasswordChangedEmail: vi.fn(async () => {}),
  };
  return { db, prisma, mail };
});

vi.mock("@prisma/prisma-client", () => ({ default: prisma }));
vi.mock("../../../prisma/prisma-client", () => ({ default: prisma }));
vi.mock("@/lib/mail", () => mail);

import { POST as register } from "@/app/api/auth/register/route";
import { POST as verify } from "@/app/api/auth/verify-email/route";
import { POST as resend } from "@/app/api/auth/verify-email/code/route";
import { authOptions } from "@/lib/auth-options";
import { EMAIL_NOT_VERIFIED } from "@/lib/password-change";
import { setPasswordWithCode } from "@/lib/password-code";

const EMAIL = "jan@example.com";
const PASSWORD = "secret123";

const request = (body: unknown) =>
  new NextRequest("http://localhost/api/auth", {
    method: "POST",
    body: JSON.stringify(body),
  });

const signUp = () =>
  register(request({ email: EMAIL, fullName: "Jan", password: PASSWORD }));

const lastCode = () => mail.sendPasswordCodeEmail.mock.calls.at(-1)![1];
const wrongCode = () => (lastCode() === "000000" ? "111111" : "000000");

// next-auth тримає справжню функцію authorize в options провайдера
const login = (password = PASSWORD) =>
  (authOptions.providers[1] as any).options.authorize({
    email: EMAIL,
    password,
  });

const googleSignIn = () =>
  authOptions.callbacks!.signIn!({
    user: { id: "g", email: EMAIL, name: "Jan" },
    account: { provider: "google", providerAccountId: "g-1", type: "oauth" },
  } as any);

beforeEach(() => {
  db.users = [];
  db.codes = [];
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("email verification", () => {
  it("registers an unverified account and emails a code", async () => {
    const res = await signUp();

    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ codeSent: true });
    expect(db.users[0].verified).toBeNull();
    expect(mail.sendPasswordCodeEmail).toHaveBeenCalledWith(
      EMAIL,
      expect.stringMatching(/^\d{6}$/),
      10,
      "verify",
    );
  });

  it("keeps the account when the email fails, so a code can be resent", async () => {
    mail.sendPasswordCodeEmail.mockRejectedValueOnce(new Error("smtp"));
    const res = await signUp();

    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ codeSent: false });
    const again = await resend(request({ email: EMAIL, password: PASSWORD }));
    expect(again.status).toBe(200);
  });

  it("blocks login until the right code is entered", async () => {
    await signUp();
    await expect(login()).rejects.toThrow(EMAIL_NOT_VERIFIED);

    const res = await verify(
      request({ email: EMAIL, password: PASSWORD, code: lastCode() }),
    );

    expect(res.status).toBe(200);
    expect(db.codes).toHaveLength(0);
    expect(await login()).toMatchObject({ email: EMAIL });
  });

  it("does not reveal the unverified state to a wrong password", async () => {
    await signUp();
    expect(await login("wrong-password")).toBeNull();
  });

  it("rejects a wrong code and burns the code after five attempts", async () => {
    await signUp();
    const body = { email: EMAIL, password: PASSWORD };
    for (let i = 0; i < 5; i++) {
      const res = await verify(request({ ...body, code: wrongCode() }));
      expect(res.status).toBe(400);
    }

    const res = await verify(request({ ...body, code: lastCode() }));
    expect(res.status).toBe(400);
    expect(db.users[0].verified).toBeNull();
  });

  it("needs the account password to verify or resend", async () => {
    await signUp();
    const body = { email: EMAIL, password: "wrong-password" };

    expect((await verify(request({ ...body, code: lastCode() }))).status).toBe(
      400,
    );
    expect((await resend(request(body))).status).toBe(400);
    expect(db.users[0].verified).toBeNull();
    expect(mail.sendPasswordCodeEmail).toHaveBeenCalledTimes(1);
  });

  it("limits resending to once a minute", async () => {
    await signUp();
    const res = await resend(request({ email: EMAIL, password: PASSWORD }));
    expect(res.status).toBe(429);
  });

  it("treats a password reset by code as verification", async () => {
    await signUp();
    const result = await setPasswordWithCode(1, lastCode(), "new-secret");

    expect(result.ok).toBe(true);
    expect(await login("new-secret")).toMatchObject({ email: EMAIL });
  });

  it("drops a stranger's password when the owner signs in with Google", async () => {
    await signUp();
    expect(await googleSignIn()).toBe(true);

    expect(db.users[0].verified).toBeInstanceOf(Date);
    expect(db.users[0].password).toBeNull();
    expect(await login()).toBeNull();
  });

  it("keeps the password of a verified account on Google sign-in", async () => {
    db.users.push({
      id: 1,
      email: EMAIL,
      fullName: "Jan",
      password: await hash(PASSWORD, 10),
      role: "USER",
      verified: new Date(),
    });
    await googleSignIn();
    expect(await login()).toMatchObject({ email: EMAIL });
  });
});
