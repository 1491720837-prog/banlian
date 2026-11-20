// Hosting adapters can supply their supported outbound HTTP implementation.
let transport;
export function configureSourceTransport(value) {
  if (typeof value !== "function")
    throw new TypeError("Expected an HTTP transport");
  transport = value;
}
export const getSourceTransport = () => transport;
export function fetchSource(url, options) {
  return transport ? transport(url, options) : fetch(url, options);
}
