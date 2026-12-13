const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

const generateInvoice = (order) => {
  return new Promise((resolve, reject) => {

    const invoiceNo = "CZ-" + Date.now();

    const folder = path.join(__dirname, "../../private/invoices"); // not publicly served

    if (!fs.existsSync(folder)) {
      fs.mkdirSync(folder, { recursive: true });
    }

    const filePath = path.join(folder, `${invoiceNo}.pdf`);

    const doc = new PDFDocument();
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Determine order type to safely select the right fields.
    // - Freight/shipment orders: use order.pickup, order.delivery, order.vehicle, order.pricing
    // - Product orders: use order.deliveryAddress, order.items, order.productTotal
    const isProduct = order.orderType === 'product';

    const customerName = isProduct
      ? order.deliveryAddress?.contactName
      : order.delivery?.contactName;

    const pickupAddress = isProduct
      ? 'N/A (product order)'
      : order.pickup?.address || 'N/A';

    const deliveryAddress = isProduct
      ? `${order.deliveryAddress?.line1 || ''}, ${order.deliveryAddress?.city || ''}, ${order.deliveryAddress?.state || ''}`.trim()
      : order.delivery?.address || 'N/A';

    const vehicleInfo = isProduct
      ? 'N/A (product order)'
      : order.vehicle?.type || order.vehicle?.registrationNumber || 'N/A';

    const amount = isProduct
      ? order.productTotal
      : order.pricing?.totalAmount;

    doc.fontSize(22).text("CargoZent Invoice", { align: "center" });
    doc.moveDown();
    doc.fontSize(14);

    doc.text(`Invoice : ${invoiceNo}`);
    doc.text(`Order   : ${order.orderId}`);
    doc.text(`Customer: ${customerName || 'N/A'}`);
    doc.text(`Pickup  : ${pickupAddress}`);
    doc.text(`Delivery: ${deliveryAddress}`);
    doc.text(`Vehicle : ${vehicleInfo}`);
    doc.text(`Amount  : \u20b9${amount != null ? amount : 'N/A'}`);
    doc.text(`Payment : Paid`);
    doc.text(`Date    : ${new Date().toLocaleString()}`);

    doc.moveDown();
    doc.text("Thank you for choosing CargoZent.", { align: "center" });

    doc.end();

    stream.on("finish", () => resolve({ invoiceNo, filePath }));
    stream.on("error", reject);
  });
};

module.exports = {
  generateInvoice,
};