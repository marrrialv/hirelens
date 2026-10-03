"use client";

import * as React from "react";
import { useFormStatus } from "react-dom";
import { Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/primitives";
import { STAGES, STAGE_LABEL, type Application } from "@/lib/types";

/**
 * Stage, next action and notes.
 *
 * A single form rather than three auto-saving fields: an explicit save gives
 * the candidate a clear commit point for free-text notes, and keeps the
 * timeline entry for a stage change tied to a deliberate action.
 */
export function ApplicationControls({
  application,
  updateAction,
  deleteAction,
}: {
  application: Application;
  updateAction: (formData: FormData) => Promise<void>;
  deleteAction: (formData: FormData) => Promise<void>;
}) {
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);

  return (
    <div className="tile overflow-hidden">
      <form action={updateAction}>
        <input type="hidden" name="id" value={application.id} />

        <div className="px-5 pb-1 pt-5">
          <p className="text-body font-semibold text-ink-strong">This application</p>
        </div>

        <div className="space-y-5 px-5 pb-5 pt-4">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Stage" htmlFor="stage">
              <Select id="stage" name="stage" defaultValue={application.stage}>
                {STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_LABEL[stage]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="Next action"
              htmlFor="nextAction"
              hint="What is waiting on you?"
            >
              <Input
                id="nextAction"
                name="nextAction"
                defaultValue={application.nextAction ?? ""}
                placeholder="Follow up on Thursday"
              />
            </Field>
          </div>

          <Field
            label="Notes"
            htmlFor="notes"
            hint="Recruiter names, salary conversations, what went well in the screen."
          >
            <Textarea
              id="notes"
              name="notes"
              rows={6}
              defaultValue={application.notes}
              placeholder="Anything you'll want to remember three weeks from now…"
            />
          </Field>
        </div>

        <div className="flex items-center justify-between gap-3 bg-raised/50 px-5 py-3.5">
          <SaveButton />

          {confirmingDelete ? null : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmingDelete(true)}
            >
              <Trash2 className="text-ink-subtle" />
              Remove
            </Button>
          )}
        </div>
      </form>

      {confirmingDelete ? (
        <div className="bg-negative-soft px-5 py-4">
          <p className="text-body font-semibold text-ink">
            Remove this application?
          </p>
          <p className="mt-1 text-body leading-relaxed text-ink-muted">
            The application and its timeline are deleted. The underlying analysis
            is kept.
          </p>
          <div className="mt-3 flex gap-2">
            <form action={deleteAction}>
              <input type="hidden" name="id" value={application.id} />
              <Button type="submit" variant="danger" size="sm">
                Yes, remove it
              </Button>
            </form>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmingDelete(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending}>
      {pending ? null : <Check />}
      {pending ? "Saving…" : "Save changes"}
    </Button>
  );
}
