import { type SubmitEvent, useState } from "react";
import type { ApiFailure, ApiResult } from "../api/apiResult";

export function readField(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export function useFormSubmit<T>(
  action: (form: FormData) => Promise<ApiResult<T>>,
  onSuccess: (data: T) => void,
) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failure, setFailure] = useState<ApiFailure | null>(null);

  async function submit(form: FormData) {
    setIsSubmitting(true);
    setFailure(null);
    const result = await action(form);
    setIsSubmitting(false);
    if (result.ok) {
      onSuccess(result.data);
    } else {
      setFailure(result);
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(new FormData(event.currentTarget));
  }

  return { isSubmitting, failure, handleSubmit };
}
