const { invoiceRows } = require('./documentRows');
const { validateDetails, parseCharges } = require('../utils/piDetails');
const { temporaryNumber, finalizeNumber } = require('../utils/documentNumbers');
const pool = require('../config/db');


// ============================================================
// GENERATE TEMPORARY PI NUMBER
// ============================================================

function generateTemporaryPINumber() {
  return `PI-TEMP-${Date.now()}-${Math.floor(
    Math.random() * 1000000
  )}`;
}


// ============================================================
// GET ALL PIs
// ============================================================

async function getProformaInvoices(req, res) {
  try {
    const [rows] = pool.dialect === 'postgres' ? [await invoiceRows(pool)] : await pool.query(`
      SELECT
        pi.id,
        pi.pi_number,
        pi.invoice_number,
        pi.charges,
        pi.customer_id,
        c.name AS customer_name,

        pi.status,
        pi.invoice_date,
        pi.remarks,

        pi.confirmed_at,
        pi.confirmed_by,
        confirmed_user.name AS confirmed_by_name,

        pi.transaction_id,
        t.transaction_number,

        pi.created_by,
        created_user.name AS created_by_name,

        pi.created_at,
        pi.updated_at,

        pii.id AS item_id,
        pii.roll_id,
        r.roll_id AS roll_number,

        pii.product_id,
        p.sku,
        p.name AS product_name,
        p.color,
        p.width_cm,

        pii.quantity,
        pii.rate_per_meter

      FROM proforma_invoices pi

      LEFT JOIN customers c
        ON c.id = pi.customer_id

      LEFT JOIN users confirmed_user
        ON confirmed_user.id = pi.confirmed_by

      LEFT JOIN users created_user
        ON created_user.id = pi.created_by

      LEFT JOIN transactions t
        ON t.id = pi.transaction_id

      LEFT JOIN proforma_invoice_items pii
        ON pii.proforma_invoice_id = pi.id

      LEFT JOIN rolls r
        ON r.id = pii.roll_id

      LEFT JOIN products p
        ON p.id = pii.product_id

      ORDER BY
        pi.created_at DESC,
        pi.id DESC
    `);

    const map = new Map();

    for (const row of rows) {
      if (!map.has(row.id)) {
        map.set(row.id, {
          id: row.id,
          piNumber: row.pi_number,
          invoiceNumber: row.invoice_number || '',
          charges: parseCharges(row.charges),

          customerId: row.customer_id,
          customerName: row.customer_name || '',

          status: row.status,
          invoiceDate: row.invoice_date,
          remarks: row.remarks || '',

          confirmedAt: row.confirmed_at,
          confirmedBy: row.confirmed_by,
          confirmedByName:
            row.confirmed_by_name || '',

          transactionId:
            row.transaction_id,

          transactionNumber:
            row.transaction_number || '',

          createdBy: row.created_by,
          createdByName:
            row.created_by_name || '',

          createdAt: row.created_at,
          updatedAt: row.updated_at,

          items: [],
        });
      }

      const pi = map.get(row.id);

      if (row.item_id) {
        pi.items.push({
          id: row.item_id,

          rollId: row.roll_id,
          rollNumber:
            row.roll_number || '',

          productId: row.product_id,

          sku: row.sku || '',
          productName:
            row.product_name || '',
          color: row.color || '',

          width: Number(
            row.width_cm || 0
          ),

          quantity: Number(
            row.quantity || 0
          ),

          ratePerMeter: Number(
            row.rate_per_meter || 0
          ),
        });
      }
    }

    res.json(
      Array.from(map.values())
    );
  } catch (error) {
    console.error(
      'Get proforma invoices error:',
      error
    );

    res.status(500).json({
      success: false,
      message:
        'Failed to fetch proforma invoices',
    });
  }
}


// ============================================================
// GET SINGLE PI
// ============================================================

async function getProformaInvoiceById(
  req,
  res
) {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      `
      SELECT
        pi.id,
        pi.pi_number,
        pi.invoice_number,
        pi.charges,
        pi.customer_id,

        c.name AS customer_name,
        c.phone AS customer_phone,
        c.email AS customer_email,
        c.address AS customer_address,
        c.gst_number AS customer_gst_number,

        pi.status,
        pi.invoice_date,
        pi.remarks,

        pi.confirmed_at,
        pi.confirmed_by,
        confirmed_user.name AS confirmed_by_name,

        pi.transaction_id,
        t.transaction_number,

        pi.created_by,
        created_user.name AS created_by_name,

        pi.created_at,
        pi.updated_at,

        pii.id AS item_id,
        pii.roll_id,

        r.roll_id AS roll_number,
        r.remaining_length,
        r.status AS roll_status,

        pii.product_id,

        p.sku,
        p.name AS product_name,
        p.color,
        p.width_cm,

        pii.quantity,
        pii.rate_per_meter

      FROM proforma_invoices pi

      LEFT JOIN customers c
        ON c.id = pi.customer_id

      LEFT JOIN users confirmed_user
        ON confirmed_user.id = pi.confirmed_by

      LEFT JOIN users created_user
        ON created_user.id = pi.created_by

      LEFT JOIN transactions t
        ON t.id = pi.transaction_id

      LEFT JOIN proforma_invoice_items pii
        ON pii.proforma_invoice_id = pi.id

      LEFT JOIN rolls r
        ON r.id = pii.roll_id

      LEFT JOIN products p
        ON p.id = pii.product_id

      WHERE pi.id = ?

      ORDER BY pii.id ASC
      `,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message:
          'Proforma invoice not found',
      });
    }

    const first = rows[0];

    const result = {
      id: first.id,
      invoiceNumber: first.invoice_number || '',
      charges: parseCharges(first.charges),

      piNumber:
        first.pi_number,

      customerId:
        first.customer_id,

      customerName:
        first.customer_name || '',

      customerPhone:
        first.customer_phone || '',

      customerEmail:
        first.customer_email || '',

      customerAddress:
        first.customer_address || '',

      customerGstNumber:
        first.customer_gst_number || '',

      status:
        first.status,

      invoiceDate:
        first.invoice_date,

      remarks:
        first.remarks || '',

      confirmedAt:
        first.confirmed_at,

      confirmedBy:
        first.confirmed_by,

      confirmedByName:
        first.confirmed_by_name || '',

      transactionId:
        first.transaction_id,

      transactionNumber:
        first.transaction_number || '',

      createdBy:
        first.created_by,

      createdByName:
        first.created_by_name || '',

      createdAt:
        first.created_at,

      updatedAt:
        first.updated_at,

      items: [],
    };

    for (const row of rows) {
      if (row.item_id) {
        result.items.push({
          id: row.item_id,

          rollId: row.roll_id,

          rollNumber:
            row.roll_number || '',

          remainingLength:
            Number(
              row.remaining_length || 0
            ),

          rollStatus:
            row.roll_status || '',

          productId:
            row.product_id,

          sku:
            row.sku || '',

          productName:
            row.product_name || '',

          color:
            row.color || '',

          width:
            Number(
              row.width_cm || 0
            ),

          quantity:
            Number(
              row.quantity || 0
            ),

          ratePerMeter:
            Number(
              row.rate_per_meter || 0
            ),
        });
      }
    }

    res.json(result);
  } catch (error) {
    console.error(
      'Get proforma invoice error:',
      error
    );

    res.status(500).json({
      success: false,
      message:
        'Failed to fetch proforma invoice',
    });
  }
}


// ============================================================
// CREATE DRAFT PI
//
// IMPORTANT:
// - Creates only a DRAFT
// - Does NOT deduct stock
// - Does NOT create OUTWARD transaction
// - Does NOT change roll status
//
// Whole-roll rule is validated here as well.
// ============================================================

async function createProformaInvoice(
  req,
  res
) {
  let connection;
  try {
    const details = validateDetails(req.body);
    connection = await pool.getConnection();
    const {
      customerId,
      invoiceDate,
      remarks,
      createdBy,
      items,
    } = { ...req.body, userId: req.user.userId, createdBy: req.user.userId };

    // ----------------------------------------------------------
    // VALIDATION
    // ----------------------------------------------------------

    if (!customerId) {
      return res.status(400).json({
        success: false,
        message:
          'Customer is required',
      });
    }

    if (
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          'At least one item is required',
      });
    }

    // ----------------------------------------------------------
    // DUPLICATE ROLL CHECK
    // ----------------------------------------------------------

    const seenRolls = new Set();

    for (const item of items) {
      const rollId = Number(
        item.rollId
      );

      if (
        !Number.isInteger(rollId) ||
        rollId <= 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            'Invalid roll selected',
        });
      }

      if (seenRolls.has(rollId)) {
        return res.status(400).json({
          success: false,
          message:
            `Roll ${rollId} is selected more than once`,
        });
      }

      seenRolls.add(rollId);
    }

    await connection.beginTransaction();

    // ----------------------------------------------------------
    // CUSTOMER CHECK
    // ----------------------------------------------------------

    const [customerRows] =
      await connection.query(
        `
        SELECT id
        FROM customers
        WHERE id = ?
        LIMIT 1
        `,
        [customerId]
      );

    if (
      customerRows.length === 0
    ) {
      throw new Error(
        'Customer not found'
      );
    }

    // ----------------------------------------------------------
    // CREATE HEADER WITH TEMP NUMBER
    // ----------------------------------------------------------

    const tempPiNumber =
      generateTemporaryPINumber();

    const [piResult] =
      await connection.query(
        `
        INSERT INTO proforma_invoices (
          invoice_number,
          charges,
          pi_number,
          customer_id,
          status,
          invoice_date,
          remarks,
          created_by
        )
        VALUES (?, ?, ?, ?, 'DRAFT', ?, ?, ?)
        `,
        [
          details.invoiceNumber,
          JSON.stringify(details.charges),
          tempPiNumber,

          Number(
            customerId
          ),

          invoiceDate ||
            new Date()
              .toISOString()
              .slice(0, 10),

          remarks ||
            null,

          createdBy
            ? Number(createdBy)
            : null,
        ]
      );

    const piId =
      piResult.insertId;

    // ----------------------------------------------------------
    // FINAL PI NUMBER
    // ----------------------------------------------------------

    const piNumber =
      `PI-${String(piId).padStart(
        5,
        '0'
      )}`;

    await connection.query(
      `
      UPDATE proforma_invoices
      SET pi_number = ?
      WHERE id = ?
      `,
      [
        piNumber,
        piId,
      ]
    );

    // ----------------------------------------------------------
    // INSERT ITEMS
    // ----------------------------------------------------------

    for (const item of items) {
      const rollId =
        Number(item.rollId);

      const requestedQuantity =
        Number(item.quantity);

      const requestedProductId =
        Number(item.productId);

      if (
        !Number.isFinite(
          requestedQuantity
        ) ||
        requestedQuantity <= 0
      ) {
        throw new Error(
          `Invalid quantity for roll ${rollId}`
        );
      }

      // --------------------------------------------------------
      // LOCK ROLL
      // --------------------------------------------------------

      const [rollRows] =
        await connection.query(
          `
          SELECT
            id,
            roll_id,
            product_id,
            remaining_length,
            status
          FROM rolls
          WHERE id = ?
          FOR UPDATE
          `,
          [rollId]
        );

      if (
        rollRows.length === 0
      ) {
        throw new Error(
          `Roll ${rollId} not found`
        );
      }

      const roll =
        rollRows[0];

      // --------------------------------------------------------
      // AVAILABLE ONLY
      // --------------------------------------------------------

      if (
        roll.status !==
        'AVAILABLE'
      ) {
        throw new Error(
          `Roll ${
            roll.roll_id || roll.id
          } is not available`
        );
      }

      // --------------------------------------------------------
      // PRODUCT MATCH
      // --------------------------------------------------------

      if (
        Number(
          roll.product_id
        ) !== requestedProductId
      ) {
        throw new Error(
          `Product mismatch for roll ${
            roll.roll_id || roll.id
          }`
        );
      }

      const remainingLength =
        Number(
          roll.remaining_length
        );

      // --------------------------------------------------------
      // WHOLE ROLL ONLY
      // --------------------------------------------------------

      const difference =
        Math.abs(
          requestedQuantity -
            remainingLength
        );

      if (
        difference > 0.0001
      ) {
        throw new Error(
          `Roll ${
            roll.roll_id || roll.id
          } must be dispatched as a whole roll. Current remaining length is ${remainingLength} m`
        );
      }

      // --------------------------------------------------------
      // GET RATE FROM PRODUCT
      // --------------------------------------------------------

      const [productRows] =
        await connection.query(
          `
          SELECT
            id,
            rate_per_meter
          FROM products
          WHERE id = ?
          LIMIT 1
          `,
          [
            roll.product_id,
          ]
        );

      if (
        productRows.length === 0
      ) {
        throw new Error(
          `Product ${roll.product_id} not found`
        );
      }

      const ratePerMeter =
        Number(
          productRows[0]
            .rate_per_meter || 0
        );

      // --------------------------------------------------------
      // INSERT ITEM
      // --------------------------------------------------------

      await connection.query(
        `
        INSERT INTO proforma_invoice_items (
          proforma_invoice_id,
          roll_id,
          product_id,
          quantity,
          rate_per_meter
        )
        VALUES (?, ?, ?, ?, ?)
        `,
        [
          piId,

          roll.id,

          roll.product_id,

          remainingLength,

          ratePerMeter,
        ]
      );
    }

    // ----------------------------------------------------------
    // COMMIT
    // ----------------------------------------------------------

    await connection.commit();

    res.status(201).json({
      success: true,

      message:
        'Draft proforma invoice created successfully',

      id:
        Number(piId),

      piId:
        Number(piId),

      piNumber,

      status:
        'DRAFT',
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error(
      'Create proforma invoice error:',
      error
    );

    res.status(400).json({
      success: false,
      message:
        (error.code === 'ER_DUP_ENTRY' ? 'This invoice number is already in use. Choose another.' : error.message) ||
        'Failed to create proforma invoice',
    });
  } finally {
    if (connection) connection.release();
  }
}


// ============================================================
// CONFIRM PI
//
// THIS IS THE ONLY STOCK-CHANGING PI ACTION.
//
// Confirmation does:
//
// 1. Lock PI
// 2. Verify DRAFT
// 3. Lock every roll
// 4. Verify every roll is still AVAILABLE
// 5. Verify quantity == CURRENT remaining_length
// 6. Create OUTWARD transaction
// 7. Set roll remaining_length = 0
// 8. Set roll status = EMPTY
// 9. Create transaction_items
// 10. Mark PI CONFIRMED
//
// Everything occurs inside ONE MySQL transaction.
// ============================================================

async function confirmProformaInvoice(
  req,
  res
) {
  let connection;
  try {
    connection = await pool.getConnection();
    const { id } =
      req.params;

    const {
      userId,
      notes,
    } = { ...req.body, userId: req.user.userId, createdBy: req.user.userId };

    await connection.beginTransaction();

    // ----------------------------------------------------------
    // VALIDATE USER
    // ----------------------------------------------------------

    if (userId) {
      const [userRows] =
        await connection.query(
          `
          SELECT id
          FROM users
          WHERE id = ?
          LIMIT 1
          `,
          [userId]
        );

      if (
        userRows.length === 0
      ) {
        throw new Error(
          'Invalid confirming user'
        );
      }
    }

    // ----------------------------------------------------------
    // LOCK PI
    // ----------------------------------------------------------

    const [piRows] =
      await connection.query(
        `
        SELECT
          id,
          pi_number,
          customer_id,
          status
        FROM proforma_invoices
        WHERE id = ?
        FOR UPDATE
        `,
        [id]
      );

    if (
      piRows.length === 0
    ) {
      throw new Error(
        'Proforma invoice not found'
      );
    }

    const pi =
      piRows[0];

    // ----------------------------------------------------------
    // ONLY DRAFTS CAN BE CONFIRMED
    // ----------------------------------------------------------

    if (
      pi.status !==
      'DRAFT'
    ) {
      throw new Error(
        `PI ${pi.pi_number} is already ${pi.status}`
      );
    }

    // ----------------------------------------------------------
    // GET PI ITEMS
    // ----------------------------------------------------------

    const [items] =
      await connection.query(
        `
        SELECT
          id,
          roll_id,
          product_id,
          quantity
        FROM proforma_invoice_items
        WHERE proforma_invoice_id = ?
        ORDER BY id ASC
        `,
        [id]
      );

    if (
      items.length === 0
    ) {
      throw new Error(
        'PI has no items'
      );
    }

    // ----------------------------------------------------------
    // LOCK + VALIDATE EVERY ROLL
    // ----------------------------------------------------------

    const lockedRolls = [];

    for (const item of items) {
      const [rollRows] =
        await connection.query(
          `
          SELECT
            id,
            roll_id,
            product_id,
            original_length,
            remaining_length,
            status
          FROM rolls
          WHERE id = ?
          FOR UPDATE
          `,
          [item.roll_id]
        );

      if (
        rollRows.length === 0
      ) {
        throw new Error(
          `Roll ${item.roll_id} not found`
        );
      }

      const roll =
        rollRows[0];

      // --------------------------------------------------------
      // MUST STILL BE AVAILABLE
      // --------------------------------------------------------

      if (
        roll.status !==
        'AVAILABLE'
      ) {
        throw new Error(
          `Roll ${
            roll.roll_id || roll.id
          } is no longer available`
        );
      }

      // --------------------------------------------------------
      // PRODUCT MUST MATCH
      // --------------------------------------------------------

      if (
        Number(
          roll.product_id
        ) !==
        Number(
          item.product_id
        )
      ) {
        throw new Error(
          `Product mismatch for roll ${
            roll.roll_id || roll.id
          }`
        );
      }

      const quantity =
        Number(
          item.quantity
        );

      const remaining =
        Number(
          roll.remaining_length
        );

      // --------------------------------------------------------
      // VALID NUMBERS
      // --------------------------------------------------------

      if (
        !Number.isFinite(
          quantity
        ) ||
        quantity <= 0
      ) {
        throw new Error(
          `Invalid quantity for roll ${
            roll.roll_id || roll.id
          }`
        );
      }

      if (
        !Number.isFinite(
          remaining
        ) ||
        remaining <= 0
      ) {
        throw new Error(
          `Roll ${
            roll.roll_id || roll.id
          } has no remaining stock`
        );
      }

      // --------------------------------------------------------
      // WHOLE ROLL RULE
      //
      // This is the critical protection against:
      //
      // Draft created at 50m
      // Roll later becomes 30m
      // Confirming 50m
      //
      // OR any attempt to partially dispatch a roll.
      // --------------------------------------------------------

      const difference =
        Math.abs(
          quantity -
            remaining
        );

      if (
        difference > 0.0001
      ) {
        throw new Error(
          `Roll ${
            roll.roll_id || roll.id
          } changed after the draft was created. Draft quantity: ${quantity} m, current remaining length: ${remaining} m. The PI cannot be confirmed.`
        );
      }

      lockedRolls.push({
        ...roll,

        quantity,

        remaining,
      });
    }

    // ----------------------------------------------------------
    // GENERATE TRANSACTION NUMBER
    // ----------------------------------------------------------

    let transactionNumber = temporaryNumber('OUT');

    const [transactionResult] =
      await connection.query(
        `
        INSERT INTO transactions (
          transaction_number,
          transaction_type,
          customer_id,
          supplier_id,
          user_id,
          notes
        )
        VALUES (
          ?,
          'OUTWARD',
          ?,
          NULL,
          ?,
          ?
        )
        `,
        [
          transactionNumber,

          pi.customer_id,

          userId
            ? Number(userId)
            : null,

          notes ||
            `Outward against ${pi.pi_number}`,
        ]
      );

    const transactionId =
      transactionResult.insertId;
    transactionNumber = await finalizeNumber(connection, 'transaction', transactionId, 'OUT');

    // ----------------------------------------------------------
    // DEDUCT ALL ROLLS
    // ----------------------------------------------------------

    let totalQuantity = 0;

    for (
      const roll of lockedRolls
    ) {
      // --------------------------------------------------------
      // Because quantity == remaining, this always becomes zero.
      // --------------------------------------------------------

      await connection.query(
        `
        UPDATE rolls
        SET
          remaining_length = 0,
          status = 'EMPTY',
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
        `,
        [roll.id]
      );

      // --------------------------------------------------------
      // CREATE TRANSACTION ITEM
      // --------------------------------------------------------

      await connection.query(
        `
        INSERT INTO transaction_items (
          transaction_id,
          roll_id,
          quantity
        )
        VALUES (?, ?, ?)
        `,
        [
          transactionId,

          roll.id,

          roll.quantity,
        ]
      );

      totalQuantity +=
        roll.quantity;
    }

    // ----------------------------------------------------------
    // CONFIRM PI
    // ----------------------------------------------------------

    await connection.query(
      `
      UPDATE proforma_invoices
      SET
        status = 'CONFIRMED',
        confirmed_at = CURRENT_TIMESTAMP,
        confirmed_by = ?,
        transaction_id = ?
      WHERE id = ?
      `,
      [
        userId
          ? Number(userId)
          : null,

        transactionId,

        id,
      ]
    );

    // ----------------------------------------------------------
    // COMMIT EVERYTHING
    // ----------------------------------------------------------

    await connection.commit();

    res.json({
      success: true,

      message:
        'Proforma invoice confirmed successfully',

      piId:
        Number(id),

      piNumber:
        pi.pi_number,

      status:
        'CONFIRMED',

      transactionId,

      transactionNumber,

      totalQuantity,
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error(
      'Confirm proforma invoice error:',
      error
    );

    res.status(400).json({
      success: false,
      message:
        error.message ||
        'Failed to confirm proforma invoice',
    });
  } finally {
    if (connection) connection.release();
  }
}


// ============================================================
// CANCEL DRAFT PI
//
// Cancellation does NOT touch stock because stock was never
// deducted when the draft was created.
// ============================================================

async function cancelProformaInvoice(
  req,
  res
) {
  let connection;
  try {
    connection = await pool.getConnection();
    const { id } =
      req.params;

    await connection.beginTransaction();

    const [rows] =
      await connection.query(
        `
        SELECT
          id,
          pi_number,
          status
        FROM proforma_invoices
        WHERE id = ?
        FOR UPDATE
        `,
        [id]
      );

    if (
      rows.length === 0
    ) {
      throw new Error(
        'Proforma invoice not found'
      );
    }

    const pi =
      rows[0];

    if (
      pi.status !==
      'DRAFT'
    ) {
      throw new Error(
        'Only draft proforma invoices can be cancelled'
      );
    }

    await connection.query(
      `
      UPDATE proforma_invoices
      SET status = 'CANCELLED'
      WHERE id = ?
      `,
      [id]
    );

    await connection.commit();

    res.json({
      success: true,

      message:
        'Proforma invoice cancelled',

      piId:
        Number(id),

      piNumber:
        pi.pi_number,

      status:
        'CANCELLED',
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error(
      'Cancel proforma invoice error:',
      error
    );

    res.status(400).json({
      success: false,
      message:
        error.message ||
        'Failed to cancel proforma invoice',
    });
  } finally {
    if (connection) connection.release();
  }
}


// ============================================================
// EXPORTS
// ============================================================

async function updateProformaInvoiceRates(req, res) {
  let connection;
  try {
    const id = Number(req.params.id);
    const items = req.body.items;
    if (!Number.isInteger(id) || id <= 0 || !Array.isArray(items) || !items.length) {
      return res.status(400).json({ message: 'A valid PI and item rates are required.' });
    }
    const seen = new Set();
    for (const item of items) {
      const itemId = Number(item.id);
      const rate = Number(item.ratePerMeter);
      if (!Number.isInteger(itemId) || itemId <= 0 || seen.has(itemId) ||
          !['number', 'string'].includes(typeof item.ratePerMeter) ||
          String(item.ratePerMeter).trim() === '' ||
          !Number.isFinite(rate) || rate < 0 || rate > 99999999.99 ||
          Math.abs(rate * 100 - Math.round(rate * 100)) > 0.000001) {
        return res.status(400).json({ message: 'Each rate must be a non-negative amount with at most two decimal places.' });
      }
      seen.add(itemId);
    }
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [invoices] = await connection.query(
      'SELECT id, status FROM proforma_invoices WHERE id = ? FOR UPDATE', [id]
    );
    if (!invoices.length || invoices[0].status !== 'DRAFT') {
      if (connection) await connection.rollback();
      return res.status(invoices.length ? 409 : 404).json({ message: 'Only existing draft PIs can have their rates edited.' });
    }
    const [rows] = await connection.query(
      'SELECT id FROM proforma_invoice_items WHERE proforma_invoice_id = ? FOR UPDATE', [id]
    );
    if (items.some(item => !rows.some(row => Number(row.id) === Number(item.id)))) {
      if (connection) await connection.rollback();
      return res.status(400).json({ message: 'An item does not belong to this PI.' });
    }
    for (const item of items) {
      await connection.query(
        'UPDATE proforma_invoice_items SET rate_per_meter = ? WHERE id = ? AND proforma_invoice_id = ?',
        [Number(item.ratePerMeter), Number(item.id), id]
      );
    }
    await connection.query('UPDATE proforma_invoices SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    await connection.commit();
    return res.json({ success: true, message: 'PI rates saved.' });
  } catch (error) {
    if (connection) if (connection) await connection.rollback();
    console.error('Update PI rates error:', error);
    return res.status(500).json({ message: 'Failed to save PI rates.' });
  } finally {
    if (connection) if (connection) connection.release();
  }
}


// Replace a draft atomically; confirmation and editing serialize on the PI row.
async function updateProformaInvoice(req, res) {
  let connection;
  try {
    const id = Number(req.params.id);
    const details = validateDetails(req.body);
    const { items, customerId, invoiceDate, remarks } = req.body;
    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(Number(customerId)) || Number(customerId) <= 0) throw new Error('Invalid PI or customer.');
    if (!Array.isArray(items) || !items.length || items.length > 1000) throw new Error('Select between 1 and 1000 rolls.');
    if (typeof invoiceDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate) || Number.isNaN(Date.parse(invoiceDate)) || new Date(invoiceDate).toISOString().slice(0, 10) !== invoiceDate) throw new Error('Enter a valid invoice date.');
    if (typeof remarks !== 'string' || remarks.length > 1000) throw new Error('Remarks must be at most 1000 characters.');
    const seen = new Set();
    for (const item of items) {
      const rollId = Number(item.rollId), rate = Number(item.ratePerMeter);
      if (!Number.isInteger(rollId) || rollId <= 0 || seen.has(rollId)) throw new Error('Select valid rolls without duplicates.');
      if (item.ratePerMeter === '' || item.ratePerMeter == null || !Number.isFinite(rate) || rate < 0 || rate > 99999999.99 || Math.abs(rate * 100 - Math.round(rate * 100)) > 0.00001) throw new Error('Enter valid rates with up to two decimals.');
      seen.add(rollId);
    }
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [headers] = await connection.query('SELECT id, status, updated_at FROM proforma_invoices WHERE id = ? FOR UPDATE', [id]);
    if (!headers.length) { await connection.rollback(); return res.status(404).json({ message: 'PI not found.' }); }
    if (headers[0].status !== 'DRAFT') { await connection.rollback(); return res.status(409).json({ message: 'Only draft PIs can be edited.' }); }
    const [customers] = await connection.query('SELECT id FROM customers WHERE id = ?', [customerId]);
    if (!customers.length) throw new Error('Customer not found.');
    const validated = [];
    for (const item of [...items].sort((a, b) => Number(a.rollId) - Number(b.rollId))) {
      const [rows] = await connection.query('SELECT id, product_id, remaining_length, status FROM rolls WHERE id = ? FOR UPDATE', [item.rollId]);
      const roll = rows[0];
      if (!roll || roll.status !== 'AVAILABLE' || Number(roll.remaining_length) <= 0) throw new Error(`Roll ${item.rollId} is no longer available.`);
      if (Number(roll.product_id) !== Number(item.productId) || !Number.isFinite(Number(item.quantity)) || Math.abs(Number(item.quantity) - Number(roll.remaining_length)) > 0.0001) throw new Error(`Roll ${item.rollId} has changed. Reload the PI and select the whole roll again.`);
      validated.push({ ...item, quantity: Number(roll.remaining_length) });
    }
    await connection.query('UPDATE proforma_invoices SET invoice_number = ?, charges = ?, customer_id = ?, invoice_date = ?, remarks = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [details.invoiceNumber, JSON.stringify(details.charges), customerId, invoiceDate, remarks, id]);
    await connection.query('DELETE FROM proforma_invoice_items WHERE proforma_invoice_id = ?', [id]);
    for (const item of validated) {
      await connection.query('INSERT INTO proforma_invoice_items (proforma_invoice_id, roll_id, product_id, quantity, rate_per_meter) VALUES (?, ?, ?, ?, ?)', [id, item.rollId, item.productId, item.quantity, item.ratePerMeter]);
    }
    await connection.commit();
    res.json({ success: true, id });
  } catch (error) {
    if (connection) await connection.rollback();
    res.status(error.code === 'ER_DUP_ENTRY' ? 409 : 400).json({ message: error.code === 'ER_DUP_ENTRY' ? 'This invoice number is already in use. Choose another.' : error.message || 'Could not save PI.' });
  } finally { if (connection) connection.release(); }
}

async function suggestInvoiceNumber(req, res) {
  try {
    const [rows] = await pool.query('SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM proforma_invoices');
    let next = Number(rows[0].next_id);
    let suggestion;
    do {
      suggestion = `INV-${String(next++).padStart(5, '0')}`;
      const [used] = await pool.query('SELECT id FROM proforma_invoices WHERE invoice_number = ? LIMIT 1', [suggestion]);
      if (!used.length) break;
    } while (true);
    res.json({ suggestion });
  } catch { res.status(500).json({ message: 'Unable to suggest an invoice number.' }); }
}

module.exports = {
  updateProformaInvoice,
  suggestInvoiceNumber,
  updateProformaInvoiceRates,
  getProformaInvoices,
  getProformaInvoiceById,
  createProformaInvoice,
  confirmProformaInvoice,
  cancelProformaInvoice,
};
