# Media Hub

A modern web application for storing, organizing, and managing your photos and videos. Built with Node.js, Express, MongoDB, and a responsive frontend.

## Features

- **File Upload**: Drag & drop or click to upload photos and videos
- **Media Organization**: Filter by photos, videos, or view all media
- **Album Management**: Create and organize media into albums
- **Search Functionality**: Search through your media collection
- **Responsive Design**: Works on desktop and mobile devices
- **Thumbnail Generation**: Automatic thumbnail creation for images
- **File Management**: View, organize, and delete media files

## Tech Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ODM
- **File Upload**: Multer middleware
- **Image Processing**: Sharp for thumbnail generation
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Styling**: Tailwind CSS

## Prerequisites

Before running this application, make sure you have:

- Node.js (v14 or higher)
- MongoDB (running locally or connection string to remote instance)
- npm or yarn package manager

## Installation

1. **Clone or navigate to the project directory**:
   ```bash
   cd /Users/mac/Desktop/mediaHub
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables**:
   - The `.env` file is already created with default values
   - Update `MONGODB_URI` if you're using a different MongoDB connection
   - Modify other settings as needed

4. **Start MongoDB** (if running locally):
   ```bash
   # On macOS with Homebrew:
   brew services start mongodb-community
   
   # Or start manually:
   mongod
   ```

## Running the Application

1. **Start the development server**:
   ```bash
   npm run dev
   ```
   
   Or for production:
   ```bash
   npm start
   ```

2. **Open your browser** and navigate to:
   ```
   http://localhost:3000
   ```

## Usage

### Uploading Media
- Click on the upload area or drag and drop files
- Supports common image formats (JPEG, PNG, GIF, WebP)
- Supports common video formats (MP4, AVI, MOV, WMV, FLV, WebM)
- Maximum file size: 100MB per file

### Organizing Media
- Use the sidebar to filter by media type (All Media, Photos, Videos)
- Create albums to organize your media
- Search through your collection using the search bar

### Viewing Media
- Click on any media item to view it in full size
- Videos will play with controls
- Use ESC key to close the viewer

## API Endpoints

### Media Endpoints
- `GET /api/media` - Get all media with pagination and filtering
- `POST /api/media/upload` - Upload new media files
- `GET /api/media/:id` - Get specific media item
- `PUT /api/media/:id` - Update media item
- `DELETE /api/media/:id` - Delete media item
- `GET /api/media/stats/overview` - Get media statistics

### Album Endpoints
- `GET /api/albums` - Get all albums
- `POST /api/albums` - Create new album
- `GET /api/albums/:id` - Get specific album with media
- `PUT /api/albums/:id` - Update album
- `DELETE /api/albums/:id` - Delete album
- `POST /api/albums/:id/media` - Add media to album
- `DELETE /api/albums/:id/media` - Remove media from album

## File Structure

```
mediaHub/
├── models/
│   ├── Media.js          # Media data model
│   └── Album.js          # Album data model
├── routes/
│   ├── media.js          # Media API routes
│   └── albums.js         # Album API routes
├── public/
│   ├── index.html        # Frontend HTML
│   └── app.js           # Frontend JavaScript
├── uploads/
│   ├── photos/          # Uploaded photos
│   ├── videos/          # Uploaded videos
│   └── thumbnails/      # Generated thumbnails
├── server.js            # Main server file
├── package.json         # Dependencies and scripts
├── .env                 # Environment variables
└── README.md           # This file
```

## Development

### Adding New Features
1. Backend changes go in `routes/` and `models/`
2. Frontend changes go in `public/`
3. Use `npm run dev` for auto-restart during development

### Database Schema

**Media Model**:
- filename, originalName, type, mimeType, size
- path, thumbnailPath, uploadDate, tags
- album reference, metadata (width, height, duration)

**Album Model**:
- name, description, coverImage
- createdDate, mediaCount, isDefault

## Troubleshooting

### Common Issues

1. **MongoDB Connection Error**:
   - Ensure MongoDB is running
   - Check the `MONGODB_URI` in `.env`

2. **File Upload Issues**:
   - Check file size limits
   - Ensure `uploads/` directory has write permissions

3. **Thumbnail Generation Fails**:
   - Sharp library requires native dependencies
   - Try `npm rebuild sharp`

### Performance Tips

- For large media collections, consider implementing pagination
- Use MongoDB indexes for better search performance
- Consider using a CDN for serving media files in production
- Implement image compression for better loading times

## Security Considerations

- File type validation is implemented
- File size limits are enforced
- In production, add authentication and authorization
- Consider virus scanning for uploaded files
- Use HTTPS in production

## License

This project is open source and available under the MIT License.