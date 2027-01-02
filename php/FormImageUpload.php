<?php

// FST Application Framework, Version 6.1
// Copyright (c) 2004-26, Norman Lippincott Jr, Saylorsburg PA USA
// All Rights Reserved
//
// The FST Application Framework, and its associated libraries, may
// be used only with the expressed permission of the copyright holder.
// Usage without permission is strictly prohibited.

namespace FST;

/**
 * Image file upload handler.
 *
 * An object of this type is returned as data from the FormImageControl
 * object. The FormImageControl object will return objects of this type
 * only upon a successful file upload.
 */
class FormImageUpload extends FormFileUpload {

	/**
	 * Constructor.
	 */
	public function __construct (array $fileinfo) {

		parent::__construct($fileinfo);

		// Determine image type
		if ($this->type == 'image/svg+xml')
			$this->fileinfo['imagetype'] = 'svg';
		else
			switch (exif_imagetype($this->tmp_name)) {
			case IMAGETYPE_GIF:
				$this->fileinfo['imagetype'] = 'gif';
				break;
			case IMAGETYPE_JPEG:
				$this->fileinfo['imagetype'] = 'jpeg';
				break;
			case IMAGETYPE_PNG:
				$this->fileinfo['imagetype'] = 'png';
				break;
			default:
				$this->fileinfo['imagetype'] = 'unknown';
			}
	}

	/**
	 * Get image string base64-encoded
	 *
	 * Gets a base64-encoded string of the image file, optionally scaled
	 * according to the scaling dimensions. See FileImageUpload::image for
	 * dimension options.
	 *
	 * @param mixed $dim Max scaling dimension, or dimension options array
	 * @return string Image file contents, base64-encoded
	 */
	public function base64 (mixed $dim=false) : string
		{ return base64_encode($this->read($dim)); }

	/**
	 * Get image resource.
	 *
	 * Creates an image resource from the uploaded file, optionally scaled
	 * according to the given dimension option. This method is not applicable
	 * to SVG image uploads.
	 *
	 * Dimension options may be
	 * specified to scale the uploaded image. Dimension option may be an
	 * integer or an associative array of options. If an integer, is used
	 * as the maximum dimension (width or height) in pixels. If given as an
	 * associative array, valid options are 'height', 'width', and 'upsize'
	 * for scaling. If only one of width or height are specified,
	 * the other dimension is scaled proportionately. If upsize is not given
	 * or is false and the original image is smaller (in both dimensions) as
	 * the scaling size options, no image resizing is done.
	 *
	 * Returns false if called for an SVG image upload.
	 *
	 * @param mixed $dim Max scaling dimension, or dimension options array
	 * @return \GdImage Image resource
	 */

	public function image (mixed $dim=false) : ?\GdImage {

		// Create image resource from uploaded file
		switch ($this->imagetype) {
			case 'gif':
				$img = imagecreatefromgif($this->tmp_name);
				break;

			case 'jpeg':
				$img = imagecreatefromjpeg($this->tmp_name);
				break;

			case 'png':
				$img = imagecreatefrompng($this->tmp_name);
				break;

			default:
				return null;
		}

		// Verify image creation
		if (!($img instanceof \GdImage))
			return null;

		// Correct JPEG orientation using EXIF data
		if ($this->imagetype == 'jpeg') {
			// Using '@' due to occasional EXIF warnings
			$exif = @exif_read_data($this->tmp_name);

			if (isset($exif['Orientation'])) {
				switch ($exif['Orientation']) {
					case 2:
						if (!imageflip($img, IMG_FLIP_HORIZONTAL))
							return null;
						break;

					case 3:
						$img = imagerotate($img, 180, 0);
						break;

					case 5:
						$img = imagerotate($img, -90, 0);
						if (!($img instanceof \GdImage))
							return null;
						if (!imageflip($img, IMG_FLIP_HORIZONTAL))
							return null;
						break;

					case 6:
						$img = imagerotate($img, -90, 0);
						break;

					case 7:
						$img = imagerotate($img, 90, 0);
						if (!($img instanceof \GdImage))
							return null;
						if (!imageflip($img, IMG_FLIP_HORIZONTAL))
							return null;
						break;

					case 8:
						$img = imagerotate($img, 90, 0);
						break;
				}

				if (!($img instanceof \GdImage))
					return null;
			}
		}

		// If no scaling option, return the image resource
		if (!$dim)
			return $img;

		// Get original image dimensions
		$width1 = imagesx($img);
		$height1 = imagesy($img);

		// Determine requested scaling dimensions
		if (is_array($dim)) {
			$width = isset($dim['width']) ? (int)$dim['width'] : 0;
			$height = isset($dim['height']) ? (int)$dim['height'] : 0;
			$upsize = isset($dim['upsize']) ? (bool)$dim['upsize'] : false;
		}
		else {
			if ($width1 > $height1) {
				$width = (int)$dim;
				$height = 0;
			}
			else {
				$width = 0;
				$height = (int)$dim;
			}
			$upsize = false;
		}

		// Validate scaling dimensions
		if ($width <= 0 && $height <= 0)
			return $img;

		if ($width <= 0)
			$width = (int)($width1 * $height / $height1);
		else if ($height <= 0)
			$height = (int)($height1 * $width / $width1);

		if ($width <= 0 || $height <= 0)
			return null;

		// Do not enlarge image unless explicitly requested
		if (!$upsize && $width >= $width1 && $height >= $height1)
			return $img;

		// Create scaled image resource
		$img2 = imagecreatetruecolor($width, $height);

		if (!($img2 instanceof \GdImage))
			return null;

		// Preserve transparency in PNG images
		if ($this->imagetype == 'png') {
			imagealphablending($img2, false);
			imagesavealpha($img2, true);
		}

		if (!imagecopyresampled(
			$img2, $img, 0, 0, 0, 0,
			$width, $height, $width1, $height1
		))
			return null;

		return $img2;
	}

	/**
	 * Get the image file contents.
	 *
	 * Gets the uploaded image file contents, optionally scaled
	 * according to the scaling dimensions. See FileImageUpload::image for
	 * dimension options. Scaling dimensions are ignored for SVG image
	 * uploads.
	 *
	 * @param mixed $dim Max scaling dimension, or dimension options array
	 * @return string Image file contents
	 */
	public function read (mixed $dim=false) : string {

		// If not scaled or if an SVG, just get uploaded file contents
		if (!$dim || $this->imagetype == 'svg')
			return parent::read();

		// Get scaled image resource
		$img = $this->image($dim);
		if (!($img instanceof \GdImage))
			throw new UsageException("Unable to process uploaded image.");

		// Generate image contents
		ob_start();

		switch ($this->imagetype) {
			case 'gif':
				imagegif($img);
				break;

			case 'jpeg':
				imagejpeg($img);
				break;

			default: // 'png' or 'unknown'
				imagepng($img);
		}

		return ob_get_clean();
	}

	/**
	 * Save uploaded image.
	 *
	 * Saves the uploaded image to the given path, optionally scaled
	 * according to the scaling dimensions. See FileImageUpload::image for
	 * dimension options. Scaling dimensions are ignored for SVG image
	 * uploads.
	 *
	 * @param string $path Path for saving file
	 * @param mixed $dim Max scaling dimension, or dimension options array
	 * @return bool Image creation status
	 */
	public function save (string $path, mixed $dim=false) : bool {

		// If not scaled or if an SVG, just copy the uploaded file
		if (!$dim || $this->imagetype == 'svg')
			$ret = copy($this->tmp_name, $path);
		else {
			// Get scaled image resource
			$img = $this->image($dim);
			if (!($img instanceof \GdImage))
				return false;

			switch ($this->imagetype) {
				case 'gif':
					$ret = imagegif($img, $path);
					break;

				case 'jpeg':
					$ret = imagejpeg($img, $path);
					break;

				default: // 'png' or 'unknown'
					$ret = imagepng($img, $path);
			}
		}

		// Return image file creation status
		return $ret;
	}

	/**
	 * Get HTML IMG tag source.
	 *
	 * Gets a string that may be used as the SRC attribute of an HTML IMG
	 * tag with the image data embedded directly in the tag.
	 * The image may be optionally scaled
	 * according to the scaling dimensions (but is ignored if the image type
	 * is SVG). See FileImageUpload::image for
	 * dimension options.
	 *
	 * @param mixed $dim Max scaling dimension, or dimension options array
	 * @return string Image source string
	 */
	public function src (mixed $dim=false) : string {
		return "data:{$this->type};base64," . $this->base64($dim);
	}
}
