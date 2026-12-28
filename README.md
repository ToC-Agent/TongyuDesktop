# Tongyu Desktop

Electron + Vue 3 + TypeScript + Element Plus desktop workbench.

## Development

```powershell
pnpm install
pnpm dev
```

The Electron main process uses `TONGYU_BRAIN_URL` when provided; otherwise it
connects to `http://192.168.100.202:18760`, the verified remote Brain origin.

```powershell
$env:TONGYU_BRAIN_URL = 'https://brain.example.com'
pnpm dev
```

## Checks

```powershell
pnpm typecheck
pnpm build
pnpm dist
```

The renderer never receives Node.js filesystem or process APIs. Brain requests
cross the typed preload boundary and are made by the Electron main process.

## View conventions

Each business domain lives under `src/views/<domain>/`:

- `Main.vue` owns the domain page layout and orchestration.
- `Form.vue` is used for create/edit forms or dialog contents.
- `Detail.vue` owns detail presentation and actions.
