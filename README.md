<div align="center">

# ✈️ ONDA · Airport Operations Back-Office

### A small, relational command center for airport operations

Manage flights, airports, gates, aircraft, airlines and incidents from one responsive interface.

<br />

![HTML5](https://img.shields.io/badge/HTML5-structure-e34f26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-interface-1572b6?style=for-the-badge&logo=css3&logoColor=white)
![Vanilla JavaScript](https://img.shields.io/badge/JavaScript-ES6%20modules-f7df1e?style=for-the-badge&logo=javascript&logoColor=222)
![Chart.js](https://img.shields.io/badge/Charts-Chart.js-ff6384?style=for-the-badge&logo=chartdotjs&logoColor=white)

</div>

---

## 🧭 At a glance

| | |
|---|---|
| **Purpose** | Demonstrate a clear, linked workflow for airport operations |
| **Interface** | French-language back-office with responsive navigation |
| **Data** | Relational JSON seed, persisted in browser `localStorage` |
| **Roles** | `ADMIN` for management · `OPERATOR` for read-only access |
| **Charts** | Six operational views, refreshed after data changes |

> **Design principle:** a flight references real operational records. Selecting a flight's airline, aircraft, airport and gate means choosing from existing related data—not typing disconnected labels.

## ✨ What you can do

- **Monitor operations** with four live KPIs and six purpose-driven charts.
- **Manage six linked entities** with search, sorting, filters, pagination, details and CSV export.
- **Create related records in context** with the one-level Quick Create flow.
- **Change common statuses quickly** using compact buttons: the current status is highlighted, while alternatives stay neutral gray.
- **Protect data consistency** with required-field checks, unique business codes, foreign-key validation and restricted deletion.
- **Calculate gate occupancy** from non-departed flights; occupancy is not stored as a separate gate status.
- **Reset the demo** to the original seed data from the confirmation dialog.

## 🧩 The data model

Flights are the operational center of the model. The six entities and their links are:

```text
Airports ──┬── Airlines (hub)
           ├── Gates
           ├── Aircraft (base)
           └── Flights

Airlines ──┬── Aircraft
           └── Flights

Aircraft ───── Flights ───── Incidents
Gates ───────── Flights
```

| Entity | Key relationships | Operational note |
|---|---|---|
| **Airports** | Airline hubs, gate locations, aircraft bases, flights | Holds IATA code, city and terminal list |
| **Airlines** | Hub airport; aircraft and flights | IATA code must be unique |
| **Gates** | Belongs to an airport; referenced by flights | `Disponible` / `Maintenance` are stored; `Occupée` is calculated |
| **Aircraft** | Belongs to an airline and base airport | Seats are stored here, never on a flight |
| **Flights** | References airline, aircraft, airport and optional gate | An active gate must be at the flight's airport and cannot be double-booked |
| **Incidents** | References a flight | Cause, description and open/resolved state |

### Relationship safeguards

- Referenced airports, airlines, aircraft, gates and flights cannot be deleted until their dependent records are handled.
- A flight's aircraft must belong to its selected airline.
- The aircraft selector follows the airline; the gate selector follows the airport.
- Changing a parent selection clears an invalid dependent choice and explains what needs to be selected again.
- Quick Create is available to administrators only and does not open nested Quick Create forms.

## 📊 Dashboard

### Four KPIs

1. **Active flights** — flights that have not departed.
2. **On-time performance (OTP)** — share of flights delayed by less than 15 minutes.
3. **Gate occupancy** — occupied gates as a share of non-maintenance gates.
4. **Open incidents** — unresolved incidents associated with the selected airport scope.

### Six charts

| Chart | What it answers |
|---|---|
| **OTP by airline** | Which airlines are meeting the on-time threshold? |
| **Incident causes radar** | Which operational causes occur most often? |
| **Top five delays** | Which flights have the largest delays? |
| **Gate occupancy by airport** | How many gates are available, occupied or in maintenance? |
| **Flights by status** | What is the current distribution of flight states? |
| **Average delay by airport** | How does each airport compare with the 15-minute reference? |

Use the airport selector above the dashboard to scope the KPIs and charts to one airport or all airports.

## 🎨 Visual direction

The interface uses a cool blue-and-mint palette: `#bed7e8`, `#76a8c4`, `#407ee3`, `#d9eee7` and `#8feddd`. Status and warning colors remain distinct so operational meaning stays clear.

## 👥 Demo access

| Role | Email | Password | Access |
|---|---|---|---|
| **Administrator** | `admin@app.com` | `admin123` | Create, edit, delete, Quick Create and reset |
| **Operator** | `user@app.com` | `user123` | Read-only: browse, filter, inspect and export |

> **Demo-only authentication:** the sample accounts and browser storage are intended for a local project demonstration. They are not a production identity or security system.

## 🚀 Run locally

Because the application uses ES modules and fetches JSON, open it through a local HTTP server rather than directly as a `file://` page.

### Option A — VS Code Live Server

1. Open the `dump` project folder in VS Code.
2. Start **Live Server** from `index.html`.
3. Open the local URL shown by the extension.

### Option B — Python

From the project folder:

```powershell
py -m http.server 8000
```

Then visit **http://localhost:8000**.

### First-run checklist

- Sign in with either demo account above.
- Open **Vols** and try the dependent airline, aircraft, airport and gate selectors.
- Use an adjacent **+** button to create a related record as the administrator.
- Try a quick status change and confirm the selected state is colored while the others are gray.
- Open the dashboard and check the KPI and chart refresh after a mutation.
- Sign in as `OPERATOR` and confirm mutation controls are disabled.
- Try deleting a referenced record to see the relationship restriction.

## 🗂️ Project layout

```text
dump/
├── index.html
├── README.md
├── css/
│   └── styles.css
├── data/
│   └── seed-data.json
└── js/
    ├── app.js
    ├── auth.js
    ├── crud.js
    ├── dashboard.js
    └── storage.js
```

| File | Responsibility |
|---|---|
| `index.html` | Application shell, views, tables, forms and confirmation dialogs |
| `css/styles.css` | Layout, responsive styling, status controls and modal presentation |
| `data/seed-data.json` | Demonstration records and their relationships |
| `js/storage.js` | Seed loading, local persistence, reset and relationship validation |
| `js/auth.js` | Demo sign-in, session handling and role identity |
| `js/crud.js` | Entity definitions, relationship labels, filters and record validation |
| `js/dashboard.js` | KPI calculations and Chart.js visualizations |
| `js/app.js` | Navigation, forms, CRUD actions, Quick Create and role-aware UI |

## 🛠️ Technology

- HTML5 and CSS3
- Vanilla JavaScript with ES6 modules
- Chart.js 4 for visualizations
- Browser `localStorage` for demo persistence
- Font Awesome icons

There is no application build step or package install. Chart.js and Font Awesome are loaded from their public CDNs.

## 🎓 A short oral explanation

> “The project models airport operations as six related entities. Flights reference the airline, aircraft and airport, and can reference a gate. The interface uses those relationships to offer valid choices, prevent inconsistent deletion and calculate gate occupancy from active flights. The dashboard summarizes punctuality, delays, incidents and gate use. An administrator can manage data, while an operator has read-only access.”

---

<div align="center">

**ONDA Back-Office** · A focused demonstration of relational data and operational workflows

</div>
