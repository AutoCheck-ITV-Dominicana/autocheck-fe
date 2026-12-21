---
id: traceability-matrix
source: "SRS 1.1, pp. 26–34"
---

# Trazabilidad CU ↔ requisitos ↔ PA

HTTP relativo a `/api`. Los DTO y permisos están en el [contrato](../API_CONTRACT.md). La [matriz QA](../tasks/99-qa-pa-e2e-matrix.md) define evidencia por escenario.

| CU | RF / RS / RAE / IS y referencias SRS | PA / DT | Backend | Frontend / Owner |
| --- | --- | --- | --- | --- |
| CU-01 Registrarse | IU-01, RS-09 | PA-01a–b / DT-01 | POST `auth/registro` | `/registro`, identity + citizen · A |
| CU-02 Iniciar sesión | §6.2.1.1, RS-09–11, IS-01/04 | PA-02a–d / DT-02 | POST `auth/{login,refresh,actividad,logout,recuperacion,restablecimiento}`, GET `usuarios/me` | `/login`, `/sesion-expirada`, identity · A con C para sesión/RBAC |
| CU-03 Gestionar citas | RF-CIT-01–03, RAE-01, IC-03 | PA-03a–e / DT-03 | GET `centros/{id}/disponibilidad`, `citas[/{id}]`; POST `pagos/intentos`, `citas/{id}/cancelacion`; DELETE `citas/retenciones/{id}` | `/ciudadano/citas`, appointments + availability · A |
| CU-04 Pago simulado | §6.2.1.6, RF-CIT-01/02, IS-03 | PA-04a–d / DT-04 | POST `pagos/intentos`, GET `pagos/intentos/{id}`, POST `pagos/webhook` servicio-a-servicio | `/ciudadano/pagos/[id]`, payments · A |
| CU-05 Registrar y cerrar inspección | RF-INS-01, RAE-02, EE-04, NT-002-2019 | PA-05a–e / DT-05 | GET `citas`, `catalogos/{tipo}`, `inspecciones[/{id}]`; POST `inspecciones`, `inspecciones/{id}/cierre`; PUT `inspecciones/{id}/registro` | `/inspector`, inspections · B con C para asignación y reglas |
| CU-06 Obtener certificado | RF-CER-01/02, IS-02, EE-03/06, RS-08 | PA-06a–d / DT-06 | POST `inspecciones/{id}/certificado`; GET `certificados`, `certificados/{id}`, `certificados/{id}/pdf` | `/ciudadano/certificados`, certificates · B |
| CU-07 Validar QR | §6.2.1.4, RF-CER-01/02 | PA-07a–d / DT-07 | GET `certificados/{id}/verificacion?hash=…`; verificación de firma offline | `/verificar/[id]`, certificates · B |
| CU-08 Consultar dashboards | RF-DAS-01–03, IU-03, RS-03 | PA-08a–d / DT-08 | GET `reportes/{inspecciones,alertas}` | `/admin/reportes`, dashboards · C |
| CU-09 Consultar chatbot | RF-CHAT-01/02, IS-05, RS-08 | PA-09a–d / DT-09 | POST `asistencia` | `/ciudadano/soporte` y widget, chatbot + assistance · C |
| CU-10 Consultar historial | §6.2.1.1, IU-01/02, RS-08 | PA-10a–b / DT-10 | GET `vehiculos/{id}/historial`, `inspecciones/{id}`, `inspecciones/{id}/reinspecciones` | `/ciudadano/{historial,inspecciones}`, `/inspector/vehiculos`, history + inspections · B |
| CU-11 Gestionar usuarios y roles | §6.2.1.1, RS-03 | PA-11a–b / DT-11 | GET `usuarios[/{id}]`, `usuarios/{id}/acceso`, `roles`, `permisos`; PATCH `usuarios/{id}/acceso`; DELETE `usuarios/{id}` | `/admin/usuarios`, admin + core · C |
| CU-12 Gestionar centros | RAE-01, RF-CIT-01–03 | PA-12a–c / DT-12 | GET/POST `centros`; GET/PATCH `centros/{id}`; POST `centros/{id}/rampas`; PATCH `centros/{id}/rampas/{rampaId}`; PUT `centros/{id}/horarios` | `/admin/centros`, admin · C |
| CU-13 Consultar auditorías | RS-03, IU-03 | PA-13a–b / DT-13 | GET `auditorias[/{id}]` | `/admin/auditoria`, audit · C |

El alta administrativa de marcas, modelos y colores (PR #17, `/admin/catalogo-vehicular`, `POST /api/catalogos/entradas`) aporta a IU-03 y RS-03 mediante autorización global y auditoría del backend integrado en `autocheck-api#28`. PA-10 conserva su alcance de historial y carga, PA-11 de gestión de usuarios y roles y PA-13 de consulta de auditoría. El recorrido de creación del catálogo constituye una prueba funcional adicional.

RAE-02 y la asignación de inspector son dependencias de CU-05 en el bloque C. Usan `GET/POST /api/configuracion/reglas-inspeccion` y `PUT /api/citas/{id}/inspector` desde `/admin/reglas` y `/admin/citas`.
