import { Puzzle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import type { DeviceToken } from "@/lib/types";
import { revokeDeviceAction } from "@/app/(app)/settings/device-actions";

/**
 * The browsers that can send job pages to this account.
 *
 * ## Why revoked devices stay on the list
 *
 * A disconnected browser is kept, greyed, rather than removed. Two reasons, and
 * the second is the important one: the row is a record that the browser was
 * once connected, and a security page that quietly forgets what it used to
 * permit is not much of a security page. Someone checking "did I ever connect
 * my old laptop" deserves an answer.
 *
 * The credential itself is gone the moment the button is pressed — the digest
 * is cleared in the same write that sets `revokedAt`, so the row that remains
 * cannot authenticate anything.
 *
 * ## Last used, not just connected
 *
 * "Connected in March" says nothing about whether the browser is still out
 * there sending. The last-used stamp is what makes the list actionable, and it
 * is why the capture endpoint touches it on every request.
 */
export function ConnectedDevices({ devices }: { devices: DeviceToken[] }) {
  const active = devices.filter((device) => !device.revokedAt);

  if (!devices.length) {
    return (
      <div className="mt-5 rounded-xl border border-line bg-raised/60 px-5 py-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-sunken text-ink-muted">
            <Puzzle className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-body text-ink-strong">No browsers connected.</p>
            <p className="mt-1 max-w-lg text-caption leading-relaxed text-ink-muted">
              The HireLens extension lets you send a job page straight to your
              inbox from the tab you&rsquo;re reading it in — including listings
              on boards that block us from fetching them ourselves. Install it,
              then press <span className="text-ink">Connect</span> in the
              extension.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <ul className="mt-5 divide-y divide-line">
        {devices.map((device) => (
          <li
            key={device.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3.5"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span
                  className={
                    device.revokedAt
                      ? "text-body text-ink-subtle line-through"
                      : "text-body text-ink-strong"
                  }
                >
                  {device.label}
                </span>
                {device.revokedAt ? (
                  <Badge tone="outline">Disconnected</Badge>
                ) : device.lastUsedAt ? null : (
                  <Badge tone="caution">Never used</Badge>
                )}
              </div>
              <p className="mt-0.5 text-caption text-ink-subtle">
                {device.revokedAt
                  ? `Disconnected ${formatDate(device.revokedAt)}`
                  : device.lastUsedAt
                    ? `Last used ${formatDate(device.lastUsedAt)}`
                    : `Connected ${formatDate(device.createdAt)}`}
              </p>
            </div>

            {device.revokedAt ? null : (
              <form action={revokeDeviceAction}>
                <input type="hidden" name="id" value={device.id} />
                <Button type="submit" size="sm" variant="ghost">
                  Disconnect
                </Button>
              </form>
            )}
          </li>
        ))}
      </ul>

      {active.length > 0 ? (
        <p className="mt-4 max-w-lg text-caption leading-relaxed text-ink-subtle">
          A connected browser can add jobs to your inbox. It cannot read pages on
          its own, see your other tabs, or start an analysis — analysing is
          always something you do here.
        </p>
      ) : null}
    </>
  );
}
