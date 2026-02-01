const express = require('express');
const router = express.Router();
const multer = require('multer');
const { BlobServiceClient } = require('@azure/storage-blob');
const { v4: uuidv4 } = require('uuid');

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept only images
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

// Get Azure Blob Service Client
const getBlobServiceClient = () => {
  const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
  const accountName = process.env.AZURE_STORAGE_ACCOUNT_NAME;
  const accountKey = process.env.AZURE_STORAGE_ACCOUNT_KEY;

  if (connectionString) {
    return BlobServiceClient.fromConnectionString(connectionString);
  } else if (accountName && accountKey) {
    const url = `https://${accountName}.blob.core.windows.net`;
    const { StorageSharedKeyCredential } = require('@azure/storage-blob');
    const credential = new StorageSharedKeyCredential(accountName, accountKey);
    return new BlobServiceClient(url, credential);
  }
  return null;
};

// Simple admin authentication middleware
const adminAuth = (req, res, next) => {
  const adminKey = req.headers['x-admin-key'];
  const validKey = process.env.ADMIN_KEY || 'admin123';

  if (adminKey !== validKey) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

// Upload image endpoint
router.post('/', adminAuth, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const blobServiceClient = getBlobServiceClient();

    // If Azure Storage is not configured, return error
    if (!blobServiceClient) {
      return res.status(503).json({
        error: 'Image upload not configured. Please use image URL instead.',
        hint: 'Configure AZURE_STORAGE_ACCOUNT_NAME and AZURE_STORAGE_ACCOUNT_KEY in .env'
      });
    }

    const containerName = process.env.AZURE_STORAGE_CONTAINER_NAME || 'images';
    const containerClient = blobServiceClient.getContainerClient(containerName);

    // Generate unique filename
    const extension = req.file.originalname.split('.').pop();
    const blobName = `${uuidv4()}.${extension}`;

    // Get block blob client
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);

    // Upload file
    await blockBlobClient.uploadData(req.file.buffer, {
      blobHTTPHeaders: {
        blobContentType: req.file.mimetype
      }
    });

    // Return the URL
    const imageUrl = blockBlobClient.url;

    res.json({
      success: true,
      imageUrl,
      filename: blobName
    });
  } catch (error) {
    console.error('Error uploading image:', error);
    res.status(500).json({ error: 'Failed to upload image' });
  }
});

// Get upload configuration (check if Azure Storage is configured)
router.get('/config', adminAuth, (req, res) => {
  const isConfigured = !!(
    process.env.AZURE_STORAGE_CONNECTION_STRING ||
    (process.env.AZURE_STORAGE_ACCOUNT_NAME && process.env.AZURE_STORAGE_ACCOUNT_KEY)
  );

  res.json({
    uploadEnabled: isConfigured,
    maxFileSize: '5MB',
    allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
  });
});

module.exports = router;
