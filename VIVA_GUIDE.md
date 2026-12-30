# AESTRA viva guide

AESTRA is a MERN project for discovering images, sharing original work, and organizing inspiration in collections and moodboards. MERN stands for MongoDB, Express, React, and Node.js.

## How the parts fit together

1. **React** shows pages and responds to clicks, typing, and form submissions. Vite runs the frontend at `http://localhost:5173`.
2. **Express** receives requests at `http://localhost:5000`. A route checks the input, does the work, and sends a status code and usually JSON.
3. **MongoDB Atlas** stores application data. Mongoose models define what a user, uploaded image, moodboard, and notification look like.
4. **Pixabay** supplies public gallery photos. Express calls Pixabay with a server-side API key and sends the information the gallery needs.

Express allows browser requests from the configured AESTRA frontend origin. Vite requires port 5173 so a second instance cannot silently move to another port.

## Where to read the code

| File or folder | What it does |
| --- | --- |
| `src/App.jsx` | Defines public pages and groups pages that require sign-in. |
| `src/components/` | Contains pages and smaller pieces such as the gallery, navbar, and notification bell. |
| `src/api.js` | Stores the Express address and handles ordinary JSON responses. |
| `src/App.css` and `src/index.css` | Define the Aurora theme, layouts, responsive rules, and animations. |
| `server/server.js` | Configures Express and connects the API routes, Pixabay integration, and startup. |
| `server/routes/` | Handles requests for accounts, uploads, moodboards, and notifications. |
| `server/routeHelpers.js` | Shares ID checks and the common JSON error format. |
| `server/middleware/` | Checks the signed-in user and prepares uploaded files. |
| `server/models/` | Defines the MongoDB documents and indexes used by the app. |

## React concepts used in AESTRA

- **Props** pass information to a component. The gallery receives the current search term.
- **State** remembers a value between renders. Page number, the selected upload, and whether the bell is open are examples.
- **Effects** connect a component to outside work such as a network request, a browser event, or the notification timer. Cleanup cancels old requests, removes listeners, and releases preview URLs.
- **Routes** choose the page from the browser URL. `ProtectedRoute` checks for a session in the browser. Express checks the token for every protected API request.

## Authentication and data ownership

Signup validates the details and stores a bcrypt hash of the password. Login compares the password with that hash and returns a signed JWT after a successful match. The frontend keeps the token in session storage and sends it in the `Authorization: Bearer …` header for private requests.

Express verifies the token and loads the account. An ownership check then decides whether that account may edit the image, access the moodboard, or mark the notification as read. An uploaded image has an `uploadedBy` value, a moodboard has an `owner`, and a notification has a `recipient`. A lookup can match the resource ID and the owner ID together.

Server configuration supplies the database connection, signing secret, and Pixabay key. Frontend code only needs the address of the Express API.

## Main features

| Feature | How it works |
| --- | --- |
| Gallery, search, and pagination | The gallery sends a search term and page number to `GET /api/photos`. Express requests safe-search results from Pixabay or uses a cached response. The gallery also loads creator images from `GET /api/uploads`. Load More appends the next Pixabay page. |
| Image details and downloads | Details use the matching Pixabay or creator endpoint. The download action retrieves an image as binary data. Pixabay downloads pass through Express, which checks the image host and content type. |
| Login and signup | The forms send JSON to `/api/auth/login` and `/api/auth/signup`. The backend validates the inputs and login establishes the browser session. |
| Profiles and avatars | Private profile requests read or update your bio, name, and avatar. Public creator pages load creator details and images by creator ID. |
| Creator uploads | The browser previews a selected file and sends it as form data. Multer limits size and file count, and Express checks the actual image type before saving the image record. Edit and delete routes check the uploader. |
| Follows and connections | Follow and unfollow update both accounts' lists in one MongoDB transaction. Connections use the creator's followers or following list. |
| Likes and comments | Like and unlike update the uploaded image's likes. Comments store the author and text. Routes check the input and who is allowed to delete a comment. |
| Saved images | A saved item stores an image ID and its source so the app can find the corresponding Pixabay photo or creator upload. |
| Moodboards | A moodboard is a named collection owned by a user. The owner can edit its details and add or remove image references. |
| Notifications | An interaction can create an alert for the recipient. A repeated like or follow reuses the existing alert. Each comment generates its own alert, and a user's interaction with their own image generates no alert. |
| Notification bell | The bell checks for new alerts every 15 seconds. When closed it requests the unread count. When open it loads recent alerts and the count. Marking one or all as read changes only the recipient's records. |
| Responsive design | CSS media queries adapt the layout to different screen widths. The notification dropdown follows the navbar on narrow screens. |

## An example to explain in the viva

When Alice likes Ravi's upload, React sends a request with Alice's token and the image ID. Express verifies Alice's identity, updates the matching image, and records a like notification for Ravi. Ravi's browser picks up the count on its next poll. When Ravi opens the alert, Express checks that the alert belongs to Ravi before marking it read.

If asked why the code uses shared helpers, point to a specific example. Login and signup both need to read a JSON response and report a server error. The request helper does that common work. Each form still decides which data to send and where to take the user afterward.

## Run the project

Run `npm run dev` from `AESTRA/server` for the backend and from `AESTRA` for the frontend. From `AESTRA`, `npm run lint` checks the source and `npm run build` builds the website.
