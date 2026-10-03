import type { Instrumentation } from "next";
import { reportError } from "@/lib/observability";

/**
 * Server errors, reported.
 *
 * Next calls this for any error it captures while serving a request — a
 * thrown server component, a failed route handler, a server action. The
 * request's path and method are recorded; its headers are not, because they
 * carry the session cookie.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  reportError("server", error, {
    path: request.path.split("?")[0],
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    routeType: context.routeType,
    renderSource: context.renderSource,
  });
};
