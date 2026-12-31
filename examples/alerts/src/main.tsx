// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

const main = document.querySelector('main')!;
const skipped = 2;
const message = document.createElement('p');
message.setAttribute('role', 'status');

function changeTheme() {
    const theme = document.documentElement.dataset;
    theme.sigilTheme = theme.sigilTheme === 'dark' ? 'light' : 'dark';
}

function showDetails() {
    const dialog = document.createElement('dialog');
    dialog.className = 'sigil-overlay';
    dialog.setAttribute('aria-label', 'Import details');
    dialog.onclose = () => dialog.remove();
    dialog.append(<AlertDetails title="Import details" tone="warning"
        metrics={[
            { label: 'Imported', value: 48 },
            { label: 'Skipped', value: skipped, highlight: true },
            { label: 'Updated', value: 5 },
            { label: 'Pending', value: 0 },
        ]}
        dismiss={{ label: 'Close details', onClick: () => dialog.close() }}
        leading={{ label: 'Change theme', onClick: changeTheme }}
        primary={{ label: 'Done', onClick: () => dialog.close() }}
    />);
    main.append(dialog);
    dialog.showModal();
}

const notice = <AlertBanner title="Some rows need attention" tone="warning"
    summary={[<strong>{skipped} rows</strong>, ' have missing titles.']}
    action={{ label: 'View details', onClick: showDetails }}
    more={[
        { label: 'Change theme', onClick: changeTheme },
        { label: 'Retry', disabled: true, onClick: () => {} },
        { label: 'Show filename', onClick: () => { message.textContent = 'plants.csv'; } },
    ]}
    dismiss={{ label: 'Dismiss notice', onClick: () => {
        notice.remove();
        message.textContent = 'Notice dismissed.';
    } }}
/>;
main.append(notice, message);
