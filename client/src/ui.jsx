import React from "react";
export const date = (value) =>
  new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export const values = (form) => Object.fromEntries(new FormData(form));
export function Badge({ value }) {
  return <span className={"badge " + value.toLowerCase()}>{value}</span>;
}
export function ErrorLine({ message }) {
  return message ? (
    <p className="error" role="alert">
      {message}
    </p>
  ) : null;
}
