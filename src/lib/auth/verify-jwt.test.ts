import { createLocalJWKSet, exportJWK, generateKeyPair, type JWTPayload, SignJWT, UnsecuredJWT } from "jose";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("~/env.js", () => ({
  env: {
    COGNITO_USER_POOL_ID: "eu-central-1_TestPool",
    COGNITO_CLIENT_ID: "web-client",
    COGNITO_CLIENT_SECRET: "test-secret",
  },
}));

const { createAccessTokenVerifier, refusedTokenClaims } = await import("./verify-jwt");

const ISSUER = "https://cognito-idp.eu-central-1.amazonaws.com/eu-central-1_TestPool";
const KID = "test-key";

let privateKey: CryptoKey;
let verify: ReturnType<typeof createAccessTokenVerifier>;

beforeAll(async () => {
  const pair = await generateKeyPair("RS256");
  privateKey = pair.privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: KID, alg: "RS256" };
  verify = createAccessTokenVerifier({
    keys: createLocalJWKSet({ keys: [jwk] }),
    issuer: ISSUER,
    clientIds: ["web-client"],
  });
});

const now = () => Math.floor(Date.now() / 1000);

/** A Cognito access token as the pool issues them, with `overrides` applied. */
function claims(overrides: JWTPayload = {}): JWTPayload {
  return {
    iss: ISSUER,
    sub: "4f1c-sub",
    username: "4f1c-username",
    client_id: "web-client",
    token_use: "access",
    exp: now() + 3600,
    iat: now(),
    ...overrides,
  };
}

const sign = (payload: JWTPayload) =>
  new SignJWT(payload).setProtectedHeader({ alg: "RS256", kid: KID }).sign(privateKey);

describe("createAccessTokenVerifier", () => {
  it("accepts a Cognito access token of our client", async () => {
    const exp = now() + 3600;
    const result = await verify(await sign(claims({ exp })));
    expect(result).toEqual({ user: { sub: "4f1c-sub", username: "4f1c-username" }, expiresAt: exp });
  });

  it("refuses an ID token", async () => {
    expect(await verify(await sign(claims({ token_use: "id" })))).toBeNull();
  });

  it("refuses a token issued to another app client", async () => {
    expect(await verify(await sign(claims({ client_id: "other-client" })))).toBeNull();
  });

  it("refuses a token without a client_id", async () => {
    expect(await verify(await sign(claims({ client_id: undefined })))).toBeNull();
  });

  it("refuses another issuer", async () => {
    expect(
      await verify(await sign(claims({ iss: "https://cognito-idp.eu-central-1.amazonaws.com/eu-central-1_Other" }))),
    ).toBeNull();
  });

  it("refuses an expired token", async () => {
    expect(await verify(await sign(claims({ exp: now() - 10 })))).toBeNull();
  });

  it("refuses a token without a username", async () => {
    expect(await verify(await sign(claims({ username: undefined })))).toBeNull();
    expect(await verify(await sign(claims({ username: "" })))).toBeNull();
  });

  it("refuses a token without a sub", async () => {
    expect(await verify(await sign(claims({ sub: undefined })))).toBeNull();
  });

  it("refuses HS256, even signed with a key it would otherwise accept", async () => {
    const hs = await new SignJWT(claims())
      .setProtectedHeader({ alg: "HS256", kid: KID })
      .sign(new TextEncoder().encode("a-shared-secret-of-thirty-two-bytes!"));
    expect(await verify(hs)).toBeNull();
  });

  it('refuses alg "none"', async () => {
    expect(await verify(new UnsecuredJWT(claims()).encode())).toBeNull();
  });

  it("refuses a token signed by another key", async () => {
    const other = await generateKeyPair("RS256");
    const forged = await new SignJWT(claims()).setProtectedHeader({ alg: "RS256", kid: KID }).sign(other.privateKey);
    expect(await verify(forged)).toBeNull();
  });

  it("refuses junk", async () => {
    expect(await verify("not-a-jwt")).toBeNull();
    expect(await verify("")).toBeNull();
  });
});

describe("refusedTokenClaims", () => {
  it("reads only the issuer, client and use", async () => {
    const token = await sign(claims({ client_id: "backend-client" }));
    expect(refusedTokenClaims(token)).toEqual({ iss: ISSUER, client_id: "backend-client", token_use: "access" });
  });

  it("is null for junk", () => {
    expect(refusedTokenClaims("junk")).toBeNull();
  });
});
