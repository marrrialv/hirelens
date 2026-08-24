"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Card, Input } from "@/components/ui/primitives";

export function DangerZone({
  analysisCount,
  applicationCount,
  action,
}: {
  analysisCount: number;
  applicationCount: number;
  action: (formData: FormData) => Promise<void>;
}) {
  const [open, setOpen] = React.useState(false);
  const [confirmation, setConfirmation] = React.useState("");

  return (
    <Card className="border-negative/25">
      <div className="px-5 py-4">
        <p className="text-body font-semibold text-ink">
          Permanently delete your account
        </p>
        <p className="mt-1.5 max-w-2xl text-body leading-relaxed text-ink-muted">
          This removes your CV, {analysisCount}{" "}
          {analysisCount === 1 ? "analysis" : "analyses"}, {applicationCount}{" "}
          tracked {applicationCount === 1 ? "application" : "applications"} and
          every interview session. It cannot be undone and there is no recovery
          window.
        </p>

        {open ? (
          <form action={action} className="mt-4 space-y-3">
            <label
              htmlFor="confirm"
              className="block text-body text-ink-muted"
            >
              Type <span className="font-mono font-semibold text-ink">DELETE</span>{" "}
              to confirm.
            </label>
            <Input
              id="confirm"
              name="confirm"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off"
              className="max-w-56"
            />
            <div className="flex gap-2">
              <DeleteButton disabled={confirmation !== "DELETE"} />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setOpen(false);
                  setConfirmation("");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <Button
            variant="danger"
            size="sm"
            className="mt-4"
            onClick={() => setOpen(true)}
          >
            Delete account
          </Button>
        )}
      </div>
    </Card>
  );
}

function DeleteButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" size="sm" disabled={disabled || pending}>
      {pending ? "Deleting…" : "Delete my account"}
    </Button>
  );
}
