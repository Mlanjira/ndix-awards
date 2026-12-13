// Client-side Appwrite setup. Only ever holds PUBLIC config — the endpoint
// and project ID are meant to be visible in the browser bundle. Never put an
// API key in here.
import { Account, Client } from "appwrite";

const endpoint = import.meta.env.VITE_APPWRITE_ENDPOINT;
const project = import.meta.env.VITE_APPWRITE_PROJECT_ID;

export const isAppwriteConfigured = Boolean(endpoint && project);

// Missing public configuration must not crash every screen during rendering.
// Account requests stay disabled until both values are provided.
export const client = new Client()
  .setEndpoint(endpoint || "https://cloud.appwrite.io/v1")
  .setProject(project || "");

// Reuse this instead of `new Account(client)` all over the app.
export const account = new Account(client);
