# API reference

Base URL: `http://localhost:5000/api`. All responses are JSON. Protected routes need the header `Authorization: Bearer <token>` (get a token from login or register).

## Auth
| Method | Path | Body | Access |
|---|---|---|---|
| POST | /auth/register | name, email, password (8+ chars), department? | Public |
| POST | /auth/login | email, password | Public |
| GET | /auth/me | - | Login |

## Items
| Method | Path | Notes | Access |
|---|---|---|---|
| GET | /items | Query: `q`, `category`, `type` (lost/found), `location`, `status` (open/claimed/returned), `sort` (newest/oldest), `page`, `limit` (max 30) | Public |
| GET | /items/stats | Counts for the home page | Public |
| GET | /items/:id | Item details | Public |
| POST | /items | multipart form: title, category, description, location, date, type, image? (max 3 MB) | Login |
| GET | /items/mine | Your reports | Login |
| PATCH | /items/:id | Any item field, or a new `image` | Owner / Admin |
| DELETE | /items/:id | Also removes its image and claims | Owner / Admin |
| GET | /items/admin/all | Every report | Admin |

Categories: Electronics, ID & Cards, Books & Notes, Bags, Keys, Clothing, Accessories, Other.

## Claims
| Method | Path | Body | Access |
|---|---|---|---|
| POST | /claims | itemId, message (10-500 chars) | Login |
| GET | /claims/mine | - | Login |
| GET | /claims/received | - | Login |
| PATCH | /claims/:id | status: `approved` or `rejected` | Item owner / Admin |
| GET | /claims/admin/all | - | Admin |

Rules: you cannot claim your own item, only `open` items accept claims, one claim per user per item. Approving a claim sets the item to `claimed` and rejects its other pending claims.

## Errors
`400` validation or bad ID, `401` not logged in, `403` not allowed, `404` not found, `409` duplicate, `429` rate limit (250 requests per 15 minutes), `500` server error. Body: `{ "message": "..." }`.
