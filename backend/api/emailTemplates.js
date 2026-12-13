/**
 * Escapes HTML special characters to prevent HTML injection in email templates.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds the HTML body for food expiry notification emails.
 */
export function buildExpiryEmailHtml(items) {
  const itemsHtml = items
    .map((item) => {
      const name = escapeHtml(item?.name || 'Unnamed item');
      const expiryDate = escapeHtml(item?.expiryDate || 'Unknown');
      const daysLeft = Number(item?.daysLeft);
      const isExpired = Number.isFinite(daysLeft) && daysLeft < 0;
      const statusText = isExpired
        ? '<span style="color: #C53030;">Already Expired!</span>'
        : Number.isFinite(daysLeft)
        ? `<span style="color: #744210;">Expires in ${daysLeft} days</span>`
        : '<span style="color: #744210;">Expiring soon</span>';

      return `
        <li style="margin-bottom: 10px; padding: 10px; background-color: ${
          isExpired ? '#FED7D7' : '#FAF089'
        }; border-radius: 4px;">
          <strong>${name}</strong><br>
          Expires: ${expiryDate}<br>
          ${statusText}
        </li>
      `;
    })
    .join('');

  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #2c5282;">Food Items Expiring Soon</h2>
      <p>Hello,</p>
      <p>The following items in your inventory are expiring soon:</p>
      <ul style="list-style: none; padding: 0;">
        ${itemsHtml}
      </ul>
      <p>Please check these items and take appropriate action.</p>
    </div>
  `;
}
