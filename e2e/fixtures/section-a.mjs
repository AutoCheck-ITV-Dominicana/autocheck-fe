import { randomUUID } from "node:crypto";
import { reportIds } from "./section-c-reports.mjs";

const ids = {
  center: "10000000-0000-4000-8000-000000000001",
  ramp: "10000000-0000-4000-8000-000000000002",
  brand: "20000000-0000-4000-8000-000000000001",
  model: "20000000-0000-4000-8000-000000000002",
  color: "20000000-0000-4000-8000-000000000003",
  defectCategory: "20000000-0000-4000-8000-000000000004",
  defectSubcategory: "20000000-0000-4000-8000-000000000005",
};
const center = { id: ids.center, nombre: "Centro ciudadano E2E", direccion: "Santo Domingo", activo: true };
const fixtureInspector = {
  id: "10000000-0000-4000-8000-000000000003", correo: "inspector@example.invalid",
  nombre: "Inspector de demostración", celular: "", rol: "Inspector", permisos: [],
  centroId: center.id, activo: true, version: 1, archivadoUtc: null, cedula: null,
};
const fixtureInspectors = [fixtureInspector, {
  ...fixtureInspector, id: "10000000-0000-4000-8000-000000000004",
  correo: "inspector-ajeno@example.invalid", nombre: "Segundo inspector de demostración",
}];
const managedUser = { id: reportIds.inspector, correo: "manuela@example.invalid", nombre: "Manuela Prueba", celular: "",
  rol: "Ciudadano", permisos: [], centroId: null, activo: true, version: 1, archivadoUtc: null, cedula: "900-0000100-1" };
export const managedUsers = [managedUser, ...fixtureInspectors];
const initialManagedUsers = managedUsers.map((user) => ({ ...user }));

export function resetManagedUsers() {
  managedUsers.forEach((user, index) => Object.assign(user, initialManagedUsers[index]));
}

const catalogs = {
  marcas: [{ id: ids.brand, nombre: "Marca E2E", padreId: null }],
  modelos: [{ id: ids.model, nombre: "Modelo E2E", padreId: ids.brand }],
  colores: [{ id: ids.color, nombre: "Color E2E", padreId: null }],
  "defectos-categorias-v1": [{ id: ids.defectCategory, nombre: "FRENOS", padreId: null }],
  "defectos-subcategorias-v1": [{ id: ids.defectSubcategory, nombre: "FRENO_SERVICIO", padreId: ids.defectCategory }],
};
const vehicles = new Map();
const catalogRequests = new Map();
const attempts = new Map();
const appointments = new Map();
const inspections = new Map();
const inspectionStarts = new Map();
const inspectionClosures = new Map();
const keys = new Map();
let scenario = "APROBADO";

export function resetCitizen(next) {
  vehicles.clear();
  catalogRequests.clear();
  attempts.clear();
  appointments.clear();
  inspections.clear();
  inspectionStarts.clear();
  inspectionClosures.clear();
  keys.clear();
  scenario = next ?? "APROBADO";
}

export function setCitizenOutcome(id, estado) {
  const attempt = attempts.get(id);
  if (attempt) attempt.estado = estado;
}

const ok = (body, status = 200) => ({ status, body });
const fail = (status, codigo) => ({ status, codigo });
const notFound = () => fail(404, "RECURSO_NO_ENCONTRADO");
const severityCounts = { Leve: "l", Mediano: "md", Grave: "g" };

function idempotencyKey(request, url, user) {
  const key = request.headers["idempotency-key"];
  return typeof key === "string" && key.trim() && key.length <= 128
    ? JSON.stringify([user.id, request.method, url.pathname, key]) : null;
}

export function hasPendingAssignments(inspectorId) {
  return [...appointments.values()].some((item) =>
    item.inspectorId === inspectorId && (item.estado === "CONFIRMADA" || item.estado === "EN_INSPECCION"));
}

const districtDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Santo_Domingo", dateStyle: "short" });

function inspectionDateFilter(query) {
  const from = query.get("desde");
  const through = query.get("hasta");
  return ({ inicioUtc }) => {
    const day = districtDay.format(new Date(inicioUtc));
    return (!from || day >= from) && (!through || day <= through);
  };
}

function validDefect(defect) {
  if (!defect || typeof defect.descripcion !== "string" || !defect.descripcion.trim() || defect.descripcion.length > 300
    || !Object.hasOwn(severityCounts, defect.severidad) || !Number.isInteger(defect.cantidad)
    || defect.cantidad < 1 || defect.cantidad > 100) return false;
  const category = catalogs["defectos-categorias-v1"].find((item) => item.nombre === defect.categoria);
  return Boolean(category && catalogs["defectos-subcategorias-v1"]
    .some((item) => item.padreId === category.id && item.nombre === defect.subcategoria));
}

function paginate(items, query) {
  const size = Number(query.get("tamano") ?? 20);
  const offset = (Number(query.get("pagina") ?? 1) - 1) * size;
  return { items: items.slice(offset, offset + size) };
}

export async function sectionA(request, url, user, readJson) {
  const [, , resource, id, extra] = url.pathname.split("/");
  const method = request.method;
  const own = (entry) => entry?.actor === user.id;
  const paged = (items) => ({ items: url.searchParams.get("pagina") > 1 ? [] : items });
  const denied = () => fail(403, "ACCESO_DENEGADO");
  const assigned = (appointment) => user.rol === "Inspector" && user.activo && !user.archivadoUtc
    && user.centroId === appointment.centroId && user.id === appointment.inspectorId;
  const inScope = (appointment) => own(appointment)
    || (user.rol === "Administrador" && (!user.centroId || user.centroId === appointment.centroId))
    || assigned(appointment);
  const canReadInspection = ({ appointment }) => inScope(appointment)
    && (user.rol !== "Administrador" || user.permisos.includes("auditoria.consultar"));

  if (resource === "citas" && method === "GET" && !extra) {
    if (id) {
      const appointment = appointments.get(id);
      return appointment && inScope(appointment) ? ok(appointment) : notFound();
    }
    const status = url.searchParams.get("estado");
    const items = [...appointments.values()].filter((item) => inScope(item) && (!status || item.estado === status))
      .sort((a, b) => b.inicioUtc.localeCompare(a.inicioUtc) || a.id.localeCompare(b.id));
    return ok(paginate(items, url.searchParams));
  }
  if (resource === "citas" && method === "PUT" && extra === "inspector") {
    if (user.rol !== "Administrador" || !user.permisos.includes("centros.gestionar")) return denied();
    const { inspectorId } = await readJson(request);
    const appointment = appointments.get(id);
    if (!appointment) return notFound();
    if (!inScope(appointment)) return denied();
    if (appointment.estado !== "CONFIRMADA") return fail(409, "CITA_INICIADA");
    const inspector = managedUsers.find((person) => person.id === inspectorId);
    if (!inspector || inspector.rol !== "Inspector" || !inspector.activo || inspector.archivadoUtc
      || inspector.centroId !== appointment.centroId) {
      return fail(400, "SOLICITUD_INVALIDA");
    }
    appointment.inspectorId = inspectorId;
    return ok(appointment);
  }
  if (resource === "inspecciones" && method === "POST" && !id) {
    if (user.rol !== "Inspector" || !user.activo) return denied();
    const { citaId } = await readJson(request);
    const appointment = appointments.get(citaId);
    if (!appointment) return notFound();
    const vehicle = vehicles.get(appointment.vehiculoId);
    if (!assigned(appointment) || !vehicle || vehicle.archivadoUtc) return denied();
    const startKey = idempotencyKey(request, url, user);
    if (!startKey) return fail(400, "SOLICITUD_INVALIDA");
    const previous = inspectionStarts.get(startKey);
    if (previous) return previous.citaId === citaId ? previous.reply : fail(409, "IDEMPOTENCIA_CONFLICTO");
    if (appointment.estado !== "CONFIRMADA") return fail(409, "CITA_NO_CONFIRMADA");

    const { vehiculoId, centroId, rampaId, inspectorId, inspeccionAnteriorId } = appointment;
    const inspection = {
      id: randomUUID(), vehiculoId, centroId, rampaId, inspectorId, inspeccionAnteriorId: inspeccionAnteriorId ?? null,
      estado: "ABIERTA", inicioUtc: new Date().toISOString(), cierreUtc: null, resultado: null,
      versionReglas: "inicial", version: 0, defectos: null, m: 3, l: 0, md: 0, g: 0,
    };
    const reply = { ...ok(inspection, 201), location: `/api/inspecciones/${inspection.id}` };
    appointment.estado = "EN_INSPECCION";
    inspections.set(inspection.id, { inspection, appointment });
    inspectionStarts.set(startKey, { citaId, reply });
    return reply;
  }
  const registration = method === "PUT" && extra === "registro";
  const closing = method === "POST" && extra === "cierre";
  if (resource === "inspecciones" && (registration || closing)) {
    const entry = inspections.get(id);
    if (!entry) return notFound();
    if (!assigned(entry.appointment)) return denied();
    const { versionEsperada, defectos } = await readJson(request);
    if (!Number.isSafeInteger(versionEsperada) || versionEsperada < 0) return fail(400, "SOLICITUD_INVALIDA");
    const closeKey = closing ? idempotencyKey(request, url, user) : null;
    if (closing && !closeKey) return fail(400, "SOLICITUD_INVALIDA");
    const previous = inspectionClosures.get(closeKey);
    if (previous) return previous.id === id && previous.versionEsperada === versionEsperada
      ? ok(previous.inspection) : fail(409, "IDEMPOTENCIA_CONFLICTO");
    const { inspection } = entry;
    if (inspection.estado !== "ABIERTA") return fail(409, "INSPECCION_CERRADA");
    if (inspection.version !== versionEsperada) return fail(409, "VERSION_DESACTUALIZADA");
    const record = registration ? defectos : inspection.defectos;
    if (!Array.isArray(record) || record.length > 100 || !record.every(validDefect)) return fail(400, "SOLICITUD_INVALIDA");
    const counts = { l: 0, md: 0, g: 0 };
    for (const defect of record) counts[severityCounts[defect.severidad]] += defect.cantidad;
    entry.inspection = { ...inspection, ...counts, defectos: record, version: inspection.version + 1 };
    if (closing) {
      const { l, md, g } = counts;
      entry.inspection.estado = "CERRADA";
      entry.inspection.cierreUtc = new Date().toISOString();
      entry.inspection.resultado = g >= 1 || md >= 2 || l > inspection.m ? "Rechazado" : "Aprobado";
      entry.appointment.estado = "COMPLETADA";
      inspectionClosures.set(closeKey, { id, versionEsperada, inspection: entry.inspection });
    }
    return ok(entry.inspection);
  }
  if (resource === "inspecciones" && method === "GET" && (!extra || extra === "reinspecciones")) {
    if (id) {
      const entry = inspections.get(id);
      if (!entry) return notFound();
      if (!canReadInspection(entry)) return denied();
      if (!extra) return ok(entry.inspection);
      const related = [...inspections.values()].filter(canReadInspection).map(({ inspection }) => inspection)
        .filter((inspection) => inspection.inspeccionAnteriorId === id)
        .sort((a, b) => a.inicioUtc.localeCompare(b.inicioUtc) || a.id.localeCompare(b.id));
      return ok(paginate(related, url.searchParams));
    }
    const status = url.searchParams.get("estado");
    const items = [...inspections.values()].filter(canReadInspection).map(({ inspection }) => inspection)
      .filter(inspectionDateFilter(url.searchParams))
      .filter((item) => !status || item.estado === status)
      .sort((a, b) => b.inicioUtc.localeCompare(a.inicioUtc) || a.id.localeCompare(b.id));
    return ok(paginate(items, url.searchParams));
  }
  if (resource === "catalogos" && id === "solicitudes") {
    if (user.rol !== "Ciudadano") return denied();
    const ownRequests = catalogRequests.get(user.id) ?? [];
    if (method === "GET") {
      const requestId = url.searchParams.get("id");
      return ok(paginate(ownRequests.filter((entry) => !requestId || entry.id === requestId), url.searchParams));
    }
    if (method === "POST") {
      const body = await readJson(request);
      const normalize = (value) => (value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/gu, " ");
      const brand = body.marcaId ? catalogs.marcas.find((entry) => entry.id === body.marcaId)?.nombre : body.marca;
      const previous = ownRequests.find((entry) => entry.estado === "PENDIENTE" && entry.tipo === body.tipo &&
        normalize(entry.nombre) === normalize(body.nombre) && normalize(entry.marca) === normalize(brand));
      if (previous) return ok(previous);
      const item = { id: randomUUID(), tipo: body.tipo, nombre: body.nombre, marca: brand ?? null,
        estado: "PENDIENTE", catalogoId: null, motivo: null };
      ownRequests.unshift(item);
      catalogRequests.set(user.id, ownRequests);
      return ok(item);
    }
  }
  if (resource === "catalogos" && method === "GET" && Object.hasOwn(catalogs, id)) {
    const parent = url.searchParams.get("padreId");
    const clean = (name) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const term = clean(url.searchParams.get("q") ?? "");
    const items = catalogs[id].filter((item) => (!parent || item.padreId === parent) && clean(item.nombre).includes(term));
    return ok({ ...paginate(items, url.searchParams), pagina: Number(url.searchParams.get("pagina") ?? 1), siguienteCursor: null });
  }
  if (resource === "vehiculos" && id && extra === "historial" && method === "GET") {
    const vehicle = vehicles.get(id);
    if (!vehicle) return notFound();
    const authorizedStaff = user.rol === "Inspector" || (user.rol === "Administrador" && user.permisos.includes("auditoria.consultar"));
    const authorized = own(vehicle) || (authorizedStaff && [...appointments.values()]
      .some((item) => item.vehiculoId === id && inScope(item)));
    if (!authorized) return denied();
    if (scenario === "HISTORIAL_INVALIDO") return ok({ items: [null] });
    const status = url.searchParams.get("estado");
    const result = url.searchParams.get("resultado");
    const items = [...inspections.values()].filter(canReadInspection).map(({ inspection }) => inspection)
      .filter(inspectionDateFilter(url.searchParams))
      .filter((item) => item.vehiculoId === id && item.estado === "CERRADA"
        && (!status || status === item.estado) && (!result || result === item.resultado))
      .sort((a, b) => b.cierreUtc.localeCompare(a.cierreUtc) || a.id.localeCompare(b.id));
    const size = Number(url.searchParams.get("tamano") ?? 20);
    const pagina = Number(url.searchParams.get("pagina") ?? 1);
    const cursor = url.searchParams.get("cursor");
    const offset = cursor ? items.findIndex((item) => item.id === cursor) + 1 : (pagina - 1) * size;
    if (cursor && offset === 0) return fail(400, "CURSOR_INVALIDO");
    const page = items.slice(offset, offset + size);
    return ok({
      items: page.map(({ id, cierreUtc, resultado, versionReglas, centroId, inspeccionAnteriorId, m, l, md, g }) =>
        ({ id, cierreUtc, resultado, versionReglas, centroId, inspeccionAnteriorId, m, l, md, g })),
      pagina: cursor ? null : pagina,
      siguienteCursor: items.length > offset + size ? page.at(-1).id : null,
    });
  }
  if (user.rol === "Inspector" && resource === "vehiculos" && id && !extra && method === "GET") {
    const vehicle = vehicles.get(id);
    if (!vehicle || ![...appointments.values()].some((item) => item.vehiculoId === id && inScope(item))) return notFound();
    return ok(vehicle);
  }
  if (user.rol !== "Ciudadano") return undefined;
  if (resource === "usuarios" && id === "me" && method === "PATCH") {
    const body = await readJson(request);
    if (user.version !== body.version) return fail(409, "VERSION_DESACTUALIZADA");
    Object.assign(user, body, { version: user.version + 1 });
    return ok(user);
  }
  if (resource === "vehiculos") {
    const items = [...vehicles.values()].filter(own);
    const item = vehicles.get(id);
    if (method === "GET" && !id) return ok({ ...paged(items.filter((v) => !v.archivadoUtc)), pagina: 1, siguienteCursor: null });
    if (method === "POST" && !id) {
      const body = await readJson(request);
      const value = { ...body, id: randomUUID(), actor: user.id, version: 1, archivadoUtc: null };
      value.catalogo = {
        marcaId: ids.brand, marca: catalogs.marcas[0].nombre, modelo: catalogs.modelos[0].nombre,
        color: catalogs.colores[0].nombre, modeloActivo: true, colorActivo: true,
      };
      vehicles.set(value.id, value);
      return ok(value, 201);
    }
    if (!own(item) || item.archivadoUtc) return notFound();
    if (method === "GET" && !extra) return ok(item);
    if (method === "PATCH") {
      const body = await readJson(request);
      if (body.version !== item.version) return fail(409, "VERSION_DESACTUALIZADA");
      Object.assign(item, body, { version: item.version + 1 });
      return ok(item);
    }
    if (method === "DELETE") {
      item.archivadoUtc = new Date().toISOString();
      return ok(undefined, 204);
    }
  }
  if (resource === "centros") {
    if (!id) return ok(paged([center]));
    if (id !== ids.center) return notFound();
    if (!extra) return ok({ centro: center, rampas: [{ id: ids.ramp, centroId: id, nombre: "Rampa E2E", activa: true }], horarios: [] });
    if (extra === "disponibilidad") return ok({ zonaHoraria: "America/Santo_Domingo", bloques: [
      { rampaId: ids.ramp, inicioUtc: url.searchParams.get("fecha") + "T14:00:00Z", estado: "LIBRE", expiraUtc: null },
    ] });
  }
  if (resource === "pagos" && id === "intentos") {
    if (method === "POST" && !extra) {
      const key = user.id + request.headers["idempotency-key"];
      if (keys.has(key)) return ok(keys.get(key), 201);
      if (scenario === "OCUPADO") {
        scenario = "APROBADO";
        return fail(409, "BLOQUE_NO_DISPONIBLE");
      }
      const body = await readJson(request);
      if (!own(vehicles.get(body.vehiculoId))) return fail(403, "ACCESO_DENEGADO");
      const intentoId = randomUUID();
      const amount = { intentoId, retencionId: intentoId, expiraUtc: new Date(Date.now() + 300000).toISOString(), monto: 1000, moneda: "DOP" };
      const result = { ...amount, estado: "RETENIDO" };
      attempts.set(intentoId, { ...amount, actor: user.id, body, estado: scenario, citaId: null, reversionId: null, siguienteAccion: null });
      keys.set(key, result);
      return ok(result, 201);
    }
    const attempt = attempts.get(extra);
    if (!own(attempt)) return notFound();
    if (attempt.estado === "APROBADO" && !attempt.citaId) {
      attempt.citaId = randomUUID();
      appointments.set(attempt.citaId, { ...attempt.body, id: attempt.citaId, actor: user.id, estado: "CONFIRMADA", inspectorId: null });
    }
    return ok(attempt);
  }
  if (resource === "citas") {
    if (id === "retenciones" && method === "DELETE") {
      const attempt = attempts.get(extra);
      if (!own(attempt)) return notFound();
      if (attempt.estado === "APROBADO") return fail(409, "CITA_CONFIRMADA");
      attempt.estado = "ABANDONADO";
      return ok(undefined, 204);
    }
    const item = appointments.get(id);
    if (!own(item)) return notFound();
    if (extra === "cancelacion" && method === "POST") {
      if (item.estado === "EN_INSPECCION" || item.estado === "COMPLETADA") return fail(409, "CITA_NO_CANCELABLE");
      item.estado = "CANCELADA";
      return ok({ citaId: id, estado: item.estado, reversionId: randomUUID() });
    }
  }
}
