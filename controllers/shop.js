const fs = require("fs");
const path = require("path");

const Product = require("../models/product");
const Order = require("../models/order");
const courseConfig = require("../course.json");
const User = require("../models/user");
const PDFdoc = require("pdfkit");
const ITEMS_PER_PAGE = 3;


exports.getIndex = (req, res, next) => {
  res.render("shop/index", {
    pageTitle: "Market",
    path: "/",
    studyLevel: courseConfig.studyLevel,
    classesName: courseConfig.classesName,
  });
};

exports.getProducts = async (req, res, next) => {
  try{
    const page = +req.query.page || 1;
    const totalItems = await Product.find().countDocuments();
    const products = await Product.find()
      .skip((page - 1) * ITEMS_PER_PAGE)
      .limit(ITEMS_PER_PAGE);
    //console.log(products);
    res.render("shop/product-list", {
      prods: products,
      pageTitle: "Products",
      path: "/products",
      currentPage: page, hasNextPage: ITEMS_PER_PAGE * page < totalItems,
      hasPreviousPage: page > 1, nextPage: page + 1,
      previousPage: page - 1,
      lastPage: Math.ceil(totalItems / ITEMS_PER_PAGE)
    });
  }catch(err){
    const error = new Error(err);
    error.httpStatusCode = 500;
    return next(error);
  }
};

exports.getProduct = async (req, res, next) => {
  const prodId = req.params.productId;
  try{
    const product = await Product.findById(prodId);
    if(!product){
      throw new Error("Product does not exist.");
    }
    res.render("shop/product-detail", {
      product: product,
      pageTitle: product.title,
      path: "/products",
    });
  }catch(err){
    const error = new Error(err);
    error.httpStatusCode = 500;
    return next(error);
  }
};

exports.getCart = async (req, res, next) => {
  try{
    const user = await User.findOne({_id: req.session.user._id});
    const produser = await user.populate("cart.items.productId");
    const products = user.cart.items;
    res.render("shop/cart", {
      path: "/cart",
      pageTitle: "Your Cart",
      products: products,
    });
  }catch(err){
    const error = new Error(err);
    error.httpStatusCode = 500;
    return next(error);
  }
};


exports.postCart = async (req, res, next) => {
  const prodId = req.body.productId;
  try{
    const product = await Product.findById(prodId);
    if(!product){
      throw new Error("Product does not exist.");
    }
    const user = await User.findOne({_id: req.session.user._id});
    await user.addToCart(product);
    res.redirect("/cart");
  }catch(err){
    const error = new Error(err);
    error.httpStatusCode = 500;
    return next(error);
  }
};

exports.postCartDeleteProduct = async (req, res, next) => {
  const prodId = req.body.productId;
  try{
    const user = await User.findOne({_id: req.session.user._id});
    await user.removeFromCart(prodId);
    res.redirect("/cart");
  }catch(err){
    const error = new Error(err);
    error.httpStatusCode = 500;
    return next(error);
  }
};

exports.postOrder = async (req, res, next) => {
  try{
    const user = await User.findOne({_id: req.session.user._id});
    const produser = await user.populate("cart.items.productId");
    const products = produser.cart.items.map(i => {
      return {quantity: i.quantity, product: {...i.productId._doc}};
    });
    const order = new Order({
      user: {
        email: user.email,
        userId: user._id,

      },
      products: products
    });
    await order.save();
    await user.clearCart();
    res.redirect("/orders");
  } catch(err){
    const error = new Error(err);
    error.httpStatusCode = 500;
    return next(error);
  }
};

exports.getOrders = async (req, res, next) => {
  Order.find({'user.userId': req.session.user._id})
    .then(orders => {
      res.render('shop/orders', {
        path: '/orders',
        pageTitle: 'Your Orders',
        orders: orders
      });
    })
    .catch((err) => {
      const error = new Error(err);
      error.httpStatusCode = 500;
      return next(error);
    });
};



exports.getInvoice = async (req, res, next) => {
  const orderId = req.params.orderId;
  const fontRegular = path.join(__dirname, '..', 'public', 'assets', 'DejaVuSans.ttf');
  const fontBold    = path.join(__dirname, '..', 'public', 'assets', 'DejaVuSans-Bold.ttf');
  let doc;
  

  
  try {
    const order = await Order.findById(orderId);
    if (!order) throw new Error("No order found.");

    const invoiceName = `invoice-${orderId}.pdf`;
    const invoiceDir = path.join(__dirname, "..", "data", "invoices");
    fs.mkdirSync(invoiceDir, { recursive: true }); 
    const invoicePath = path.join(invoiceDir, invoiceName);

    doc = new PDFdoc({ size: "A4", margin: 50 });
    doc.registerFont('R', fontRegular);
    doc.registerFont('B', fontBold);
    doc.font('R');

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${invoiceName}"`);

    doc.pipe(fs.createWriteStream(invoicePath));
    doc.pipe(res);

    const money = (v) => Number(v).toFixed(2).replace(".", ",");

    const drawHr = (y) => {
      doc
        .strokeColor("#cccccc")
        .lineWidth(1)
        .moveTo(doc.page.margins.left, y)
        .lineTo(doc.page.width - doc.page.margins.right, y)
        .stroke();
    };

    //logotypy
    const logoPath = path.join(__dirname, "..", "public", "img", "pk.png");
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, doc.page.margins.left, 40, { width: 80 });
    }

    // Nagłówek
    doc.font("B").fontSize(24).text("FAKTURA", { align: "right" });
    doc.font("R").fontSize(10).fillColor("#444444");
    doc.text(`Numer: ${orderId}`, { align: "right" });
    doc.text(`Data: ${new Date().toLocaleString("pl-PL")}`, { align: "right" });
    doc.fillColor("#000000");

    drawHr(120);

    // Tabela
    let y = 145;
    const xLeft = doc.page.margins.left;
    const xName = xLeft;
    const xQty = 330;
    const xUnit = 380;
    const xSum = 470;

    // Nagłówek tabeli
    doc.rect(xLeft, y - 6, doc.page.width - xLeft - doc.page.margins.right, 22).fill("#f2f2f2");
    doc.fillColor("#000").font("B").fontSize(11);
    doc.text("Produkt", xName, y);
    doc.text("Ilość", xQty, y, { width: 40, align: "right" });
    doc.text("Cena", xUnit, y, { width: 70, align: "right" });
    doc.text("Suma", xSum, y, { width: 70, align: "right" });

    doc.fillColor("#000").font("R").fontSize(11);
    y += 26;
    drawHr(y);

    let total = 0;

    for (const item of order.products) {
      const title = item.product.title;
      const qty = item.quantity;
      const unit = Number(item.product.price);
      const line = qty * unit;
      total += line;

      y += 10;
      if (y > 740) {
        doc.addPage();
        y = 70;
      }

      doc.text(title, xName, y, { width: 300 });
      doc.text(String(qty), xQty, y, { width: 40, align: "right" });
      doc.text(`${money(unit)} PLN`, xUnit, y, { width: 70, align: "right" });
      doc.text(`${money(line)} PLN`, xSum, y, { width: 70, align: "right" });

      y += 16;
      doc.strokeColor("#eeeeee").moveTo(xLeft, y).lineTo(doc.page.width - doc.page.margins.right, y).stroke();
      doc.strokeColor("#cccccc");
    }

    // Suma
    y += 18;
    drawHr(y);
    y += 12;

    doc.font("B").fontSize(14);
    doc.text("Razem:", xUnit, y, { width: 70, align: "right" });
    doc.text(`${money(total)} PLN`, xSum, y, { width: 70, align: "right" });

    // Stopka
    doc.font("R").fontSize(9).fillColor("#666666");
    doc.text("Dziękujemy za zakupy!", xLeft, 760);

    doc.end();
  } catch (err) {
    console.error(err);
    const error = new Error(err);
    error.httpStatusCode = 500;
    return next(error);
  }
};