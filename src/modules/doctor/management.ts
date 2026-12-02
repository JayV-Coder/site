import "server-only";
import { doctorGet, doctorList, type Schemas } from "./api";
import { doctorRead, readOr } from "./read";

/** As telas de gestão do Doctor numa chamada ao Supabase cada (`doctor_read`, ADR-0026 do
 * jayv-doctor); sem a leitura direta, as mesmas rotas da API. `null`: nenhum dos dois respondeu. */

type Members = { members: Schemas["Member"][]; invitations: Schemas["Invitation"][] };

/** Membros e Convites pendentes. Só Owner ou Admin com MFA (`manager`): para os outros, o banco e
 * a API recusam, então nem pergunta. */
export async function readMembers(manager: boolean): Promise<Members | null> {
  if (!manager) return null;
  return readOr<Members>("members", {}, async () => {
    const [members, invitations] = await Promise.all([
      doctorList<Schemas["Member"][]>("/memberships"),
      doctorList<Schemas["Invitation"][]>("/invitations"),
    ]);
    return members && invitations ? { members, invitations } : null;
  });
}

type Alerts = {
  rules: Schemas["AlertRule"][];
  channels: Schemas["Channel"][];
  subscriptions: Schemas["PushSubscription"][];
  preferences: Schemas["Preferences"];
};

/** A chave pública VAPID do push: a do servidor (`DOCTOR_VAPID_PUBLIC_KEY`, a mesma
 * `AID_VAPID_PUBLIC_KEY` da API) ou, sem ela, a que a API informa. */
async function pushKey(): Promise<Schemas["PushKey"] | null> {
  const configured = process.env.DOCTOR_VAPID_PUBLIC_KEY?.trim();
  if (configured) return { public_key: configured };
  return doctorList<Schemas["PushKey"]>("/push/key");
}

/** Alertas: regras, canais, as assinaturas de push e o silêncio de quem entrou, e a chave do push. */
export async function readAlerts(): Promise<(Alerts & { key: Schemas["PushKey"] | null }) | null> {
  const [alerts, key] = await Promise.all([
    readOr<Alerts>("alerts", {}, async () => {
      const [rules, channels, subscriptions, preferences] = await Promise.all([
        doctorList<Schemas["AlertRule"][]>("/alert-rules"),
        doctorList<Schemas["Channel"][]>("/notification-channels"),
        doctorList<Schemas["PushSubscription"][]>("/push-subscriptions"),
        doctorList<Schemas["Preferences"]>("/alert-preferences"),
      ]);
      return rules && channels && subscriptions && preferences ? { rules, channels, subscriptions, preferences } : null;
    }),
    pushKey(),
  ]);
  return alerts ? { ...alerts, key } : null;
}

export type WebhookWithDeliveries = Schemas["Webhook"] & { deliveries: Schemas["Delivery"][] | null };

/** Webhooks com as entregas de cada um (Owner ou Admin com MFA). Pela API, uma rota por webhook. */
export async function readWebhooks(manager: boolean): Promise<WebhookWithDeliveries[] | null> {
  if (!manager) return null;
  return readOr<WebhookWithDeliveries[]>("webhooks", {}, async () => {
    const hooks = await doctorList<Schemas["Webhook"][]>("/webhooks");
    if (!hooks) return null;
    const deliveries = await Promise.all(hooks.map((hook) => doctorList<Schemas["Delivery"][]>(`/webhooks/${encodeURIComponent(hook.id)}/deliveries`)));
    return hooks.map((hook, index) => ({ ...hook, deliveries: deliveries[index] ?? null }));
  });
}

type Knowledge = { documents: Schemas["KnowledgeDocument"][] | null; global: Schemas["GlobalDocument"][] | null };

/** A Base de conhecimento da Organização e a global. */
export async function readKnowledge(): Promise<Knowledge> {
  const direct = await doctorRead<{ documents: Schemas["KnowledgeDocument"][]; global: Schemas["GlobalDocument"][] }>("knowledge");
  if (direct.ok) return direct.value;
  const [documents, global] = await Promise.all([
    doctorList<Schemas["KnowledgeDocument"][]>("/knowledge/documents"),
    doctorList<Schemas["GlobalDocument"][]>("/knowledge/global"),
  ]);
  return { documents, global };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Um Conector e as Sincronizações. `"not_found"` quando não é da Organização. */
export async function readConnector(id: string): Promise<{
  connector: Schemas["Connector"] | "not_found" | null;
  syncs: Schemas["ConnectorSync"][] | null;
}> {
  if (!UUID.test(id)) return { connector: "not_found", syncs: null };
  const direct = await doctorRead<{ connector: Schemas["Connector"]; syncs: Schemas["ConnectorSync"][] } | null>("connector", { target: id });
  if (direct.ok) return direct.value ?? { connector: "not_found", syncs: null };
  const [connector, syncs] = await Promise.all([
    doctorGet<Schemas["Connector"]>(`/connectors/${encodeURIComponent(id)}`),
    doctorList<Schemas["ConnectorSync"][]>(`/connectors/${encodeURIComponent(id)}/syncs`),
  ]);
  return { connector, syncs };
}

/** Os Mapas entre sistemas de uma Integração; `"not_found"` quando ela não é da Organização. */
export async function readMappings(integration: string): Promise<Schemas["CorrelationMapping"][] | "not_found" | null> {
  if (!UUID.test(integration)) return "not_found";
  const direct = await doctorRead<Schemas["CorrelationMapping"][] | null>("correlation_mappings", { integration });
  if (direct.ok) return direct.value ?? "not_found";
  return doctorGet<Schemas["CorrelationMapping"][]>(`/integrations/${encodeURIComponent(integration)}/correlation-mappings`);
}

export const readAgents = () => readOr<Schemas["Agent"][]>("agents", {}, () => doctorList<Schemas["Agent"][]>("/agents"));
export const readImports = () => readOr<Schemas["Import"][]>("imports", {}, () => doctorList<Schemas["Import"][]>("/imports"));
export const readUsage = () => readOr<Schemas["Usage"]>("usage", {}, () => doctorList<Schemas["Usage"]>("/usage"));
export const readSanitization = () =>
  readOr<Schemas["SanitizationRules"]>("sanitization", {}, () => doctorList<Schemas["SanitizationRules"]>("/privacy/sanitization"));
