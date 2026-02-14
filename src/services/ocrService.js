// src/services/ocrService.js
const axios = require('axios');
const db = require('../config/database');
const logger = require('../utils/logger');

class OCRService {
  // Extract data from document using OCR API
  async extractDocumentData(documentUrl, documentType) {
    try {
      const response = await axios.post(
        process.env.OCR_API_URL,
        {
          apikey: process.env.OCR_API_KEY,
          url: documentUrl,
          language: 'eng',
          isOverlayRequired: false,
          filetype: 'JPG'
        }
      );

      const extractedText = response.data.ParsedResults[0]?.ParsedText || '';
      
      // Parse extracted text based on document type
      let parsedData = {};
      
      switch (documentType) {
        case 'aadhaar':
          parsedData = this.parseAadhaarData(extractedText);
          break;
        case 'driving_license':
          parsedData = this.parseDrivingLicenseData(extractedText);
          break;
        case 'rc':
          parsedData = this.parseRCData(extractedText);
          break;
      }

      return parsedData;
    } catch (error) {
      logger.error('Error in OCR extraction:', error);
      throw new Error('Failed to extract document data');
    }
  }

  // Parse Aadhaar card data
  parseAadhaarData(text) {
    // Simplified parsing - in production use regex patterns
    const lines = text.split('\n');
    const data = {
      name: '',
      aadhaarNumber: '',
      dob: '',
      gender: ''
    };

    lines.forEach(line => {
      if (line.includes('नाम') || line.toLowerCase().includes('name')) {
        data.name = line.replace(/[^a-zA-Z\s]/g, '').trim();
      }
      
      // Extract 12-digit Aadhaar number
      const aadhaarMatch = line.match(/\d{4}\s?\d{4}\s?\d{4}/);
      if (aadhaarMatch) {
        data.aadhaarNumber = aadhaarMatch[0].replace(/\s/g, '');
      }
    });

    return data;
  }

  // Parse Driving License data
  parseDrivingLicenseData(text) {
    const lines = text.split('\n');
    const data = {
      licenseNumber: '',
      name: '',
      validity: '',
      vehicleClasses: []
    };

    lines.forEach(line => {
      // Extract DL number pattern
      const dlMatch = line.match(/[A-Z]{2}\d{13}/);
      if (dlMatch) {
        data.licenseNumber = dlMatch[0];
      }
    });

    return data;
  }

  // Parse RC data
  parseRCData(text) {
    const lines = text.split('\n');
    const data = {
      registrationNumber: '',
      ownerName: '',
      vehicleType: '',
      model: '',
      registrationDate: ''
    };

    lines.forEach(line => {
      // Extract vehicle registration number
      const regMatch = line.match(/[A-Z]{2}\d{2}[A-Z]{1,2}\d{4}/);
      if (regMatch) {
        data.registrationNumber = regMatch[0];
      }
    });

    return data;
  }

  // Verify driver documents
  async verifyDriverDocuments(driverId) {
    try {
      const documents = await db.query(
        `SELECT * FROM driver_documents 
         WHERE driver_id = $1 AND verification_status = 'pending'`,
        [driverId]
      );

      let allVerified = true;
      
      for (const doc of documents.rows) {
        // Perform background check (simplified)
        const isValid = await this.performBackgroundCheck(doc);
        
        if (isValid) {
          await db.query(
            `UPDATE driver_documents 
             SET verification_status = 'verified', verified_at = NOW()
             WHERE id = $1`,
            [doc.id]
          );
        } else {
          allVerified = false;
          await db.query(
            `UPDATE driver_documents 
             SET verification_status = 'rejected'
             WHERE id = $1`,
            [doc.id]
          );
        }
      }

      // Update driver verification status
      if (allVerified) {
        await db.query(
          `UPDATE drivers 
           SET verification_status = 'verified'
           WHERE id = $1`,
          [driverId]
        );
        
        // Send notification
        await this.sendVerificationNotification(driverId, true);
      } else {
        await this.sendVerificationNotification(driverId, false);
      }

      return allVerified;
    } catch (error) {
      logger.error('Error verifying documents:', error);
      throw error;
    }
  }

  async performBackgroundCheck(document) {
    // In production, integrate with government APIs or verification services
    // For demo, simulate verification
    return Math.random() > 0.1; // 90% success rate
  }

  async sendVerificationNotification(driverId, isApproved) {
    try {
      const driver = await db.query(
        `SELECT u.* FROM drivers d
         JOIN users u ON d.user_id = u.id
         WHERE d.id = $1`,
        [driverId]
      );

      if (driver.rows.length > 0) {
        const message = isApproved 
          ? 'Your driver verification is complete. You can now accept rides.'
          : 'Your driver verification failed. Please check your documents and try again.';

        await db.query(
          `INSERT INTO notifications 
           (user_id, title, message, notification_type)
           VALUES ($1, $2, $3, $4)`,
          [
            driver.rows[0].id,
            'Driver Verification Update',
            message,
            'push'
          ]
        );
      }
    } catch (error) {
      logger.error('Error sending verification notification:', error);
    }
  }
}

module.exports = new OCRService();