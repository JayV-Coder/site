import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const doctorRead = vi.fn();
const doctorGet = vi.fn();
const doctorList = vi.fn();
vi.mock("./read", () => ({
  doctorRead: (...args: unknown[]) => doctorRead(...args),
  readOr: async (fn: string, args: Record<string, unknown>, fallback: () => Promise<unknown>) => {
    const direct = await doctorRead(fn, args);
    return direct.ok ? direct.value : fallback();
  },
}));
vi.mock("./api", () => ({
  doctorGet: (...args: unknown[]) => doctorGet(...args),
  doctorList: (...args: unknown[]) => doctorList(...args),
}));

const { readAlerts, readConnector, readMappings, readMembers, readWebhooks } = await import("./management");

const ID = "00000000-0000-4000-8000-000000000001";

beforeEach(() => {
  doctorRead.mockReset();
  doctorGet.mockReset();
  doctorList.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("readMembers e readWebhooks", () => {
  it("quem não gerencia nem pergunta", async () => {
    expect(await readMembers(false)).toBeNull();
    expect(await readWebhooks(false)).toBeNull();
    expect(doctorRead).not.toHaveBeenCalled();
    expect(doctorList).not.toHaveBeenCalled();
  });

  it("sem a leitura direta, os webhooks pela API com as entregas de cada um", async () => {
    doctorRead.mockResolvedValue({ ok: false });
    doctorList.mockImplementation(async (path: string) =>
      path === "/webhooks" ? [{ id: "w1" }, { id: "w2" }] : path.startsWith("/webhooks/w1") ? [{ id: "d1" }] : null);
    expect(await readWebhooks(true)).toEqual([{ id: "w1", deliveries: [{ id: "d1" }] }, { id: "w2", deliveries: null }]);
  });
});

describe("readAlerts", () => {
  it("a chave do push vem do servidor quando configurada", async () => {
    vi.stubEnv("DOCTOR_VAPID_PUBLIC_KEY", "chave");
    doctorRead.mockResolvedValue({ ok: true, value: { rules: [], channels: [], subscriptions: [], preferences: { quiet_hours: null } } });
    const alerts = await readAlerts();
    expect(alerts?.key).toEqual({ public_key: "chave" });
    expect(doctorList).not.toHaveBeenCalled();
  });

  it("sem a chave no servidor, pergunta à API", async () => {
    vi.stubEnv("DOCTOR_VAPID_PUBLIC_KEY", "");
    doctorRead.mockResolvedValue({ ok: true, value: { rules: [], channels: [], subscriptions: [], preferences: { quiet_hours: null } } });
    doctorList.mockResolvedValue({ public_key: null });
    expect((await readAlerts())?.key).toEqual({ public_key: null });
    expect(doctorList).toHaveBeenCalledWith("/push/key");
  });

  it("pela API, falta uma das quatro rotas: indisponível", async () => {
    vi.stubEnv("DOCTOR_VAPID_PUBLIC_KEY", "chave");
    doctorRead.mockResolvedValue({ ok: false });
    doctorList.mockImplementation(async (path: string) => (path === "/alert-preferences" ? null : []));
    expect(await readAlerts()).toBeNull();
  });
});

describe("readConnector e readMappings", () => {
  it("nulo na leitura é não encontrado", async () => {
    doctorRead.mockResolvedValue({ ok: true, value: null });
    expect((await readConnector(ID)).connector).toBe("not_found");
    expect(await readMappings(ID)).toBe("not_found");
  });

  it("id que não é UUID nem sai daqui", async () => {
    expect((await readConnector("x")).connector).toBe("not_found");
    expect(await readMappings("x")).toBe("not_found");
    expect(doctorRead).not.toHaveBeenCalled();
  });
});
