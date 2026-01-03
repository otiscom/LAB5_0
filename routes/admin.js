const express = require('express');

const adminController = require('../controllers/admin');

const {check, body} = require("express-validator");

const router = express.Router();

router.get('/products', adminController.checkIsLogged, adminController.getProducts);

router.get('/add-product', adminController.checkIsLogged, adminController.getAddProduct );

router.post('/add-product',
    [
        body('title')
            .isString()
            .isLength({min: 3})
            .withMessage('Title should be at least 3 characters long.')
            .trim(),
        body('price')
            .isFloat()
            .withMessage('Please enter a valid number.'),
        body('description')
            .isLength({min: 5, max: 400})
            .withMessage('Description should be 5–400 characters long.')
            .trim()
    ],adminController.checkIsLogged, adminController.postAddProduct );


router.get('/edit-product/:productId', adminController.checkIsLogged, adminController.getEditProduct);

router.post('/edit-product', 
    [
        body('title')
            .isString()
            .isLength({min: 3})
            .withMessage('Title should be at least 3 characters long.')
            .trim(),
        body('price')
            .isFloat()
            .withMessage('Please enter a valid number.'),
        body('description')
            .isLength({min: 5, max: 400})
            .withMessage('Description should be 5–400 characters long.')
            .trim()
    ],
    adminController.checkIsLogged, adminController.postEditProduct );

router.delete('/product/:productId', adminController.checkIsLogged, adminController.deleteProduct);

module.exports = router;
