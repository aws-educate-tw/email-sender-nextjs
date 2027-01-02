## Cloning

Clone the repository:

```bash
git clone https://github.com/aws-educate-tw/email-sender-nextjs.git
```

Navigate to the project directory:

```bash
cd email-sender-nextjs
```

## Installation

```bash
npm install
```

## Configuration

Set up your `.env.development`, `.env.local`, and `.env.production` files.

### Email open tracking (SCRUM-145)

The opt-in control is hidden by default. Set `NEXT_PUBLIC_EMAIL_OPEN_TRACKING_ENABLED=true` at build time only after the email service supports tracking and the team has confirmed the recipient notice and retention period. Turning the control off in a later build leaves existing history visible.

Only the Netlify deploy preview for `feature/SCRUM-145-email-open-tracking` enables the trial automatically. It routes login, files, sending and history to the corresponding Preview services. The public API distribution has no Preview path. Production and other branches keep their configured endpoints.

For the trial, sign in to Preview and upload a spreadsheet whose `Email` column contains only your own signed-in test address. Use a regular email with no copies. Opting in consents to 90 days of tracking and adds a notice to the message. If the request cannot be confirmed, check Email History before attempting another send.

Use synthetic data and a mock backend for verification.

1. Review an HTML email in Email Service. **Track opens for this send** starts unchecked. Only an explicit selection adds `track_opens: true` to the request. CC or BCC disables the control.
2. In Email History, verify that two emails for one address have separate results. Each entry in `open_tracking` represents an attempt, oldest first. Only a detected signal displays its first timestamp, in the device's time zone. A missing or empty array means **Not tracked**.
3. Check the pending, failed, no signal, tracking ended and record expired states. A denied history request should show an access message with no recipient rows.
4. Simulate a network interruption after submission. The confirmation page should offer a link to Email History and prevent a second click on Send. A validation error should allow correction.

## Running the Application

```bash
npm run dev
```

Open your browser and navigate to `http://localhost:3000/` to view the application.

## Development

1. Create your branch from the `dev-new` branch and switch to it:

   `dev` branch has been deprecated. Please create your branch from `dev-new` branch !!!

2. Make sure you have your code formatted and linted:

   ```bash
   npm run format
   npm run lint
   ```

   or

   ```bash
   npm run lint
   ```

3. Create a pull request to merge your branch into the `dev-new` branch after you have completed your development.

4. After the pull request is approved, merge your branch into the `dev-new` branch.
