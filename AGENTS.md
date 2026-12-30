# AESTRA

AESTRA is a Pinterest-inspired image gallery and creative social platform. The frontend uses React and Vite at http://localhost:5173. The Express backend runs at http://localhost:5000 and uses MongoDB Atlas, JWT authentication, and the Pixabay API.

Run one Vite instance. Vite requires port 5173 because Express allows browser requests from that origin. If Vite reports that the port is in use, open the existing AESTRA instance on port 5173 or free the port before starting it again.

The project includes image search and downloads, accounts, saved collections, creator uploads with editing and deletion, profiles and avatars, follows and connection lists, likes, comments, moodboards, and notifications.

Work inside AESTRA. Extend existing features, preserve the Aurora dark lavender theme, and keep the code easy to explain in a viva. Keep API keys, MongoDB credentials, and JWT secrets out of output and committed files. Update this roadmap as work progresses.

## Coding standards

- Use plain functions, descriptive names, early validation, and `async`/`await`.
- Keep state for values the UI needs to remember. Calculate derived values from existing state or props. Use effects for requests, browser events, and other external work, with cleanup where needed.
- Use `src/api.js` for the backend address and ordinary JSON requests. Keep special handling close to binary downloads, multipart uploads, and expired notification sessions.
- Share simple route validation through `server/routeHelpers.js`. Keep authentication, ownership checks, and public response formats visible in route handlers.
- Keep stylesheet order, breakpoints, and animation rules intact when cleaning up the cascade. Verify the build and lint before calling a refactor complete.

## Roadmap

| Day | Work | Status |
| --- | --- | --- |
| 1 | Likes and comments | Implemented |
| 2 | Custom moodboards | Implemented |
| 3 | Notifications | Implemented and verified with Atlas API and Chrome checks |
| 4 | Following feed and trending images | Planned |
| 5 | Admin dashboard | Planned |
| 6–7 | User messaging | Planned |
| 8–9 | AI visual search | Planned |
| 10 | Final testing and deployment | Planned |

## Notification behavior

The bell polls every 15 seconds. Likes and follows retain their first alert when the same user repeats the action. Each new comment gets its own alert. Self-likes and self-comments do not create notifications. Only the recipient can view or mark a notification as read.
