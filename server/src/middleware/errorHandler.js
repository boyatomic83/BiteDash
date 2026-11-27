export function notFound(req, res) {
  res.status(404).json({ message: "Not found" });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const status = err.status || (err.name === "CastError" ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ message: err.expose || status < 500 ? err.message : "Something went wrong" });
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
