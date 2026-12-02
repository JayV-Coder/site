import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const doctorRead = vi.fn();
const doctorGet = vi.fn();
const doctorList = vi.fn();
vi.mock("./read", () => ({ doctorRead: (...args: unknown[]) => doctorRead(...args) }));
vi.mock("./api", () => ({
  doctorGet: (...args: unknown[]) => doctorGet(...args),
  doctorList: (...args: unknown[]) => doctorList(...args),
}));

const { readEvent, readExecution, readIncident, readIncidentReport } = await import("./details");

const ID = "00000000-0000-4000-8000-000000000001";
const DIAGNOSIS = "00000000-0000-4000-8000-0000000000d1";

beforeEach(() => {
  doctorRead.mockReset();
  doctorGet.mockReset();
  doctorList.mockReset();
});

describe("readIncident", () => {
  it("lê tudo numa chamada e pede à API só o Diagnóstico que não veio", async () => {
    doctorRead.mockResolvedValue({
      ok: true,
      value: { incident: { id: ID }, comments: [], diagnoses: [], details: { [DIAGNOSIS]: { id: DIAGNOSIS } }, tickets: [], jira: null, servicenow: null },
    });
    doctorGet.mockResolvedValue({ id: "outro" });
    const found = await readIncident(ID, "2", true);
    expect(doctorRead).toHaveBeenCalledWith("incident", { target: ID, wanted: 2, itsm: true });
    expect(found.incident).toEqual({ id: ID });
    expect(await found.diagnosis(DIAGNOSIS)).toEqual({ id: DIAGNOSIS });
    expect(doctorGet).not.toHaveBeenCalled();
    expect(await found.diagnosis("outro")).toEqual({ id: "outro" });
    expect(doctorGet).toHaveBeenCalledWith("/diagnoses/outro");
  });

  it("versão que não é número vai sem versão", async () => {
    doctorRead.mockResolvedValue({ ok: true, value: null });
    await readIncident(ID, "abc", false);
    expect(doctorRead).toHaveBeenCalledWith("incident", { target: ID, wanted: null, itsm: false });
  });

  it("nulo na leitura é Incidente que não existe nesta Organização", async () => {
    doctorRead.mockResolvedValue({ ok: true, value: null });
    expect((await readIncident(ID, undefined, false)).incident).toBe("not_found");
  });

  it("sem a leitura direta, as rotas da API; a conexão com o ITSM só para quem abre chamado", async () => {
    doctorRead.mockResolvedValue({ ok: false });
    doctorGet.mockResolvedValue({ id: ID });
    doctorList.mockResolvedValue([]);
    const found = await readIncident(ID, undefined, false);
    expect(found.incident).toEqual({ id: ID });
    expect(doctorList).toHaveBeenCalledTimes(3);
    expect(found.jira).toBeNull();
  });

  it("id que não é UUID nem sai daqui", async () => {
    expect((await readIncident("../x", undefined, false)).incident).toBe("not_found");
    expect(doctorRead).not.toHaveBeenCalled();
  });
});

describe("readIncidentReport", () => {
  it("sem a leitura direta, pede à API o Diagnóstico final mais novo", async () => {
    doctorRead.mockResolvedValue({ ok: false });
    doctorGet.mockImplementation(async (path: string) => (path.startsWith("/diagnoses/") ? { id: "d2" } : { id: ID }));
    doctorList.mockImplementation(async (path: string) =>
      path.endsWith("/diagnoses") ? [{ id: "d3", status: "running" }, { id: "d2", status: "published" }] : []);
    const found = await readIncidentReport(ID);
    expect(found.diagnosis).toEqual({ id: "d2" });
    expect(doctorGet).toHaveBeenCalledWith("/diagnoses/d2");
  });
});

describe("readExecution e readEvent", () => {
  it("leitura direta; nulo é não encontrado", async () => {
    doctorRead.mockResolvedValueOnce({ ok: true, value: { id: ID } }).mockResolvedValueOnce({ ok: true, value: null });
    expect(await readExecution(ID)).toEqual({ id: ID });
    expect(await readEvent(ID, null)).toBe("not_found");
    expect(doctorGet).not.toHaveBeenCalled();
  });

  it("sem a leitura direta, a rota da API com o instante", async () => {
    doctorRead.mockResolvedValue({ ok: false });
    doctorGet.mockResolvedValue({ id: ID });
    await readEvent(ID, "2026-11-10T10:00:00Z");
    expect(doctorGet).toHaveBeenCalledWith(`/events/${ID}?at=2026-11-10T10%3A00%3A00Z`);
  });
});
