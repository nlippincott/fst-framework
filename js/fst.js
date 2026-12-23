/***********************************************************************
# FST JavaScript Library

A JavaScript library providing client-side support for FST Framework
applications. This module includes support for fetch-based calls and form
submissions to the framework, as well as convenience functions for
modal dialogs.

This library replaces fst-jquery.js and fst-jqueryui.js from FST version 6.1.
It is written in pure JavaScript; there is no need to include jQuery.
***********************************************************************/

// FST Application Framework, Version 7.0
// Copyright (c) 2004-26, Norman Lippincott Jr, Saylorsburg PA USA
// All Rights Reserved
//
// The FST Application Framework, and its associated libraries, may
// be used only with the expressed permission of the copyright holder.
// Usage without permission is strictly prohibited.

// If browser back button was used, flush cache
window.addEventListener('pageshow', evt => {
	if (evt.persisted)
		window.location.reload();
});

/***********************************************************************
# FSTError

Framework error class for asynchronous operations.
***********************************************************************/
class FSTError extends Error {

	constructor(message, options = {}) {

		super(message);

		this.name = 'FSTError';
		this.type = options.type ?? 'unknown';
		this.status = options.status ?? null;
		this.response = options.response ?? null;

		// Preserve the original error, if supplied
		if (options.cause)
			this.cause = options.cause;
	}
}

const fst = {

	/***********************************************************************
	## fst.call (String name, Object data = { }) {#fst-call}

	Calls an FST Controller method

	- ***name***: Controller method name
	- ***data***: Data object passed as controller method argument
	***********************************************************************/
	call: async function (name, data = { }) {

		// Type checks
		if (!(typeof name == 'string' || name instanceof String) || name === '')
			throw new TypeError("fst.call(): 'name' must be a string");
		if (data === null || typeof data != 'object' || Array.isArray(data))
			throw new TypeError("fst.call(): 'data' must be an object");

		// Result from Controller (undefined until successful)
		let result;

		// Send request
		try {
			const response = await fetch(`?${name}`, {
				method: 'POST',
				headers: { 'Content-type': 'application/json' },
				body: JSON.stringify(data)
			});

			// Retrieve response body
			const text = await response.text();

			// Check HTTP status
			if (!response.ok)
				throw new FSTError('Server returned an HTTP error', {
					type: 'http',
					status: response.status,
					response: text
				});

			// Handle no-content response
			if (response.status === 204)
				result = null;

			// Parse JSON
			else {
				try {
					result = JSON.parse(text);
				}
				catch (err) {
					throw new FSTError('Server returned invalid JSON', {
						type: 'parse',
						status: response.status,
						response: text,
						cause: err
					});
				}
			}
		}
		catch (err) {
			if (err instanceof FSTError)
				throw err;

			throw new FSTError('Network request failed', {
				type: err.name === 'AbortError' ? 'abort' : 'network',
				cause: err
			});
		}

		return result;
	},
	
	/***********************************************************************
	## fst.content (String area, Object data = { }) {#fst-content}

	Populate framework content area via Call

	- ***name***: Name of content area (from template), optional
	- ***data***: Data to be passed to the controller's content producer, optional

	Sends a Call request to the framework that produces HTML content to
	replace the content of the named content area in the page. The content
	area is an HTML element that was generated when the framework
	initially produced the page. If name is not given, replaces the
	content of the main content area.
	***********************************************************************/
	content: Object.assign(
		async (name, data = { }) => {

			// Type checks
			if (name !== undefined && !(typeof name == 'string' || name instanceof String))
				throw new TypeError("fst.content(): 'name' must be a string");
			if (data === null || typeof data != 'object' || Array.isArray(data))
				throw new TypeError("fst.content(): 'data' must be an object");

			// Get content area element
			const element = fst.content.element(name);
			if (!element)
				throw new TypeError(`fst.content(): content area "${name}" does not exist`);

			// Get replacement content and update element
			const response = await fst.call('_content', name ? { ...data, _content: name } : data);
			element.innerHTML = response;
		}, {
			/***********************************************************************
			## fst.content.element (String name) {#fst-content-element}

			Get DOM element for FST content area

			- ***name***: Name of content area (from template), optional

			Returns the DOM element for the named FST content area. If name
			is not given, returns the DOM element of the main content area.
			***********************************************************************/
			element: name => {

				// Type check
				if (name !== undefined && !(typeof name == 'string' || name instanceof String))
					throw new TypeError("fst.content.element(): 'name' must be a string");

				return document.querySelector(name ? `[data-fst="content-${name}"]` : '[data-fst="content"]');
			}
		}
	),

	/***********************************************************************
	## fst.dialog (String html, Array buttons = null, Object options = { })

	Opens a modal dialog

	- ***html***: String, plain text or HTML, message to appear in dialog
	- ***buttons***: Array, Strings for dialog buttons (default or null for no buttons)
	- ***options***: Object, options:
		- *escape*: Boolean, allow Escape key to close, default true

	Opens a modal dialog box, populating content with the provided HTML code,
	with buttons to close the dialog.
	
	The *buttons* array is to be supplied as an array of Strings, one for
	each button to appear. This may be explicitly given as null in which case
	no buttons will appear. If passed as null, the dialog can only be closed
	programatically.

	This function returns a Promise that resolves with the text of the button
	used to close the dialog. If the dialog is closed using Escape or is closed
	programmatically, the result is an empty string.
	***********************************************************************/
	dialog: Object.assign(
		(html, buttons = null, options = { }) => {

			// Type checks
			if (!(typeof html == 'string' || html instanceof String))
				throw new TypeError("fst.dialog(): 'html' must be a string");
			if (!(buttons === null || buttons instanceof Array))
				throw new TypeError("fst.dialog(): 'buttons' must be an array of strings");
			if (buttons && buttons.length)
				buttons.forEach(btn => {
					if (!(typeof btn == 'string' || btn instanceof String))
						throw new TypeError("fst.dialog(): 'buttons' must be an array of strings");
				});
			if (options !== null && (typeof options != 'object' || Array.isArray(options)))
				throw new TypeError("fst.dialog(): 'options' must be an object");

			// Apply default options
			const opts = { escape: true, ...(options ?? { }) }

			// Ensure dialog is not already open
			if (fst._dialog.open)
				throw new FSTError('fst.dialog(): a dialog is already open');

			// Populate the dialog content
			fst._dialog_content.innerHTML = html;

			// Add the buttons
			if (buttons && buttons.length) {
				const frm = document.createElement('form');
				frm.method = 'dialog';
				buttons.forEach(text => {
					const btn = document.createElement('button');
					btn.value = text;
					btn.textContent = text;
					frm.appendChild(btn);
				});
				fst._dialog_controls.replaceChildren(frm);
				fst._dialog.classList.remove('no-controls');
			}
			else
				fst._dialog.classList.add('no-controls');

			// Set up dialog close Promise
			const promise = new Promise(resolve => {
				fst._dialog_resolve = resolve;
			});

			// Prevent escape key?
			fst._dialog_escape = opts.escape;

			// Show the dialog
			fst._dialog.showModal();

			return promise;
		}, {
			/***********************************************************************
			## fst.dialog.alert (String html, String button = 'Close') {#fst-dialog-alert}

			Opens a modal alert/informational dialog box

			- ***html***: String, plain text or HTML, message to appear in dialog
			- ***button***: String, text to appear on the close button (default 'Close")

			Opens a modal dialog box, populating content with the provided message.
			Dialog box includes one button for closing the dialog.
			***********************************************************************/
			alert: (html, button = 'Close') => {

				// Type checks
				if (!(typeof html == 'string' || html instanceof String))
					throw new TypeError("fst.dialog.alert(): 'html' must be a string");
				if (!(typeof button == 'string' || button instanceof String))
					throw new TypeError("fst.dialog.alert(): 'button' must be a string");

				return fst.dialog(html, [ button ]);
			},

			/***********************************************************************
			## fst.dialog.close () {#fst-dialog-close}

			Closes the dialog box
			***********************************************************************/
			close: () => {
				if (!fst._dialog.open)
					return Promise.resolve();

				return new Promise(resolve => {
					fst._dialog.addEventListener('close', resolve, { once: true });
					fst._dialog.close();
				});
			},

			/***********************************************************************
			## fst.dialog.confirm (String html, String button_ok = 'OK', String button_cancel = 'Cancel', Object options = { })

			Opens a modal confirmation dialog box

			- ***html***: String (text or HTML), message to appear in dialog
			- ***button_ok***: String, text to appear on confirmation button, default "OK"
			- ***button_cancel***: String, text to appear on cancel button, default "Cancel"
			- ***options***: Object, options:
				- escape: Boolean, allow Escape key to close, default true

			Returns a Promise that resolves to true if the confirmation button is selected,
			or false if the cancel button is selected or the dialog is closed using Escape.

			Usage example 1:
			```
				fst.dialog.confirm('Delete this record?')
					.then(confirmed => {
						if (confirmed)
							console.log('User confirmed');
					});
			```

			Usage example 2:
			```
				if (await fst.dialog.confirm('Delete this record?')) {
					// Proceed with deletion
				}
			```
			***********************************************************************/
			confirm: (html, button_ok = 'OK', button_cancel = 'Cancel', options = { }) => {

				// Type checks
				if (!(typeof html == 'string' || html instanceof String))
					throw new TypeError("fst.dialog.confirm(): 'html' must be a string");
				if (!(typeof button_ok == 'string' || button_ok instanceof String))
					throw new TypeError("fst.dialog.confirm(): 'button_ok' must be a string");
				if (!(typeof button_cancel == 'string' || button_cancel instanceof String))
					throw new TypeError("fst.dialog.confirm(): 'button_cancel' must be a string");
				if (String(button_ok) === String(button_cancel))
					throw new TypeError("fst.dialog.confirm(): button labels must be different");
				if (options !== null && (typeof options != 'object' || Array.isArray(options)))
					throw new TypeError("fst.dialog.confirm(): 'options' must be an object");

				// Apply default options
				const opts = {
					escape: true,
					...(options ?? { })
				};

				return fst.dialog(html, [ button_ok, button_cancel ], opts)
					.then(result => result === String(button_ok));
			},

			/***********************************************************************
			## fst.dialog.content (String name, Object data = { }, Array buttons = ['Close'], Object options = { }) {#fst-dialog-content}

			Opens a modal informational dialog box with Controller-provided content

			- ***name***: String, name of the content area
			- ***data***: Object, data to accompany the content request
			- ***buttons***: Array of Strings for buttons, default ['Close']
			- ***options***: Object, options:
				- *escape*: Boolean, allow Escape key to close, default true

			Opens a modal dialog box, populating content with HTML provided by
			the Controller.
			***********************************************************************/
			content: (name, data = { }, buttons = [ 'Close' ], options = { }) => {

				// Type checks
				if (!(typeof name == 'string' || name instanceof String))
					throw new TypeError("fst.dialog.content(): 'name' must be a string");
				if (data === null || typeof data != 'object' || Array.isArray(data))
					throw new TypeError("fst.dialog.content(): 'data' must be an object");
				if (!(buttons === null || buttons instanceof Array))
					throw new TypeError("fst.dialog.content(): 'buttons' must be an array of strings");
				if (buttons && buttons.length)
					buttons.forEach(btn => {
						if (!(typeof btn == 'string' || btn instanceof String))
							throw new TypeError("fst.dialog.content(): 'buttons' must be an array of strings");
					});
				if (options !== null && (typeof options != 'object' || Array.isArray(options)))
					throw new TypeError("fst.dialog.content(): 'options' must be an object");

				const opts = {
					escape: true,
					...(options ?? { })
				};

				return fst.call('_content', { ...data, _content: name })
					.then(html => fst.dialog(html, buttons, opts));
			},

			/***********************************************************************
			## fst.dialog.form (String name, Object data = { }, Object options = { }) {#fst-dialog-form}

			Opens a dialog box with form content provided by the Controller. Content
			must include a form. Two buttons are provided, one to submit the
			form and another to cancel.

			- ***name***: String, name of the content area
			- ***data***: Object, data to accompany the content request
			- ***options***: Object, options:
				- button_ok: String, text to appear on submit button, default "OK" (or null for no button)
				- button_cancel: String, text to appear on cancel button, default "Cancel" (or null for no button)
				- *escape*: Boolean, allow Escape key to cancel, default true

			Upon successful form submission, the on_success callback specified through fst.form.options() is invoked.
			By default, if the form is contained within a dialog, the dialog is closed.
			Otherwise, the browser returns to the previous page.
			If a custom callback is specified, the application is responsible for any desired dialog-closing or navigation behavior.

			The cancel button closes the dialog without submitting the form.
			***********************************************************************/
			form: async (name, data = { }, options = { }) => {

				// Type checks
				if (!(typeof name == 'string' || name instanceof String))
					throw new TypeError("fst.dialog.form(): 'name' must be a string");

				if (data === null || typeof data != 'object' || Array.isArray(data))
					throw new TypeError("fst.dialog.form(): 'data' must be an object");

				if (options === null || typeof options != 'object' || Array.isArray(options))
					throw new TypeError("fst.dialog.form(): 'options' must be an object");

				// Apply default options
				const opts = {
					button_ok: 'OK',
					button_cancel: 'Cancel',
					escape: true,
					...options
				};

				// Validate option names
				const valid = ['button_ok', 'button_cancel', 'escape'];

				Object.keys(options).forEach(key => {
					if (!valid.includes(key))
						throw new TypeError(`fst.dialog.form(): Invalid option '${key}'`);
				});

				// Validate button text
				['button_ok', 'button_cancel'].forEach(key => {
					if (opts[key] !== null && !(typeof opts[key] == 'string' || opts[key] instanceof String))
						throw new TypeError(`fst.dialog.form(): '${key}' must be a string or null`);
				});

				// Validate escape
				if (typeof opts.escape != 'boolean')
					throw new TypeError("fst.dialog.form(): 'escape' must be a Boolean");
			
				// Check that no other dialog is open
				if (fst._dialog.open)
					throw new FSTError('fst.dialog.form(): a dialog is already open');

				// Retrieve Controller content
				const html = await fst.call('_content', {
					...data,
					_content: name
				});

				// Populate dialog content
				fst._dialog_content.innerHTML = html;

				// Locate the FST form
				const form = fst._dialog_content.querySelector('form[data-fst="form"]');

				if (!form)
					throw new Error("fst.dialog.form(): Controller content does not contain an FST form");

				// Verify form ID
				if (!form.id)
					throw new Error("fst.dialog.form(): FST form does not have an id");
			
				// Create dialog controls
				const controls = document.createElement('form');
				controls.method = 'dialog';

				// Create OK button, if requested
				if (opts.button_ok !== null) {
					const btn = document.createElement('button');
					btn.type = 'submit';
					btn.textContent = opts.button_ok;
					btn.setAttribute('form', form.id);
					controls.append(btn);
				}

				// Create Cancel button, if requested
				if (opts.button_cancel !== null) {
					const btn = document.createElement('button');
					btn.type = 'button';
					btn.textContent = opts.button_cancel;
					btn.dataset.fst = 'form-cancel';
					btn.setAttribute('form', form.id);
					controls.append(btn);
				}

				// Populate dialog controls
				fst._dialog_controls.replaceChildren(controls);

				// Update controls visibility
				if (controls.children.length)
					fst._dialog.classList.remove('no-controls');
				else
					fst._dialog.classList.add('no-controls');

				// Set Escape key behavior
				fst._dialog_escape = opts.escape;

				// Show the dialog
				fst._dialog.showModal();
			}
		}
	),
	_dialog: null,
	_dialog_content: null,
	_dialog_controls: null,
	_dialog_escape: true,
	_dialog_resolve: null,
	
	/***********************************************************************
	## fst.form (String|Object form) {#fst-form}

	Get FST form element

	- ***form***: FST form name or DOM element

	If a *form* is given as a string, return the FST form element with the
	given name. If an object, searches the DOM for the FST form element to
	which the element belongs (which may be *form* itself). If no such element
	exists, returns *null*.

	Note that a *form* element is returned only if such form was created by
	the FST Controller.
	***********************************************************************/
	form: Object.assign(
		form => {

			// If 'form' given as a string, search the DOM for FST form with the given name
			if (typeof form === 'string' || form instanceof String)
				return document.querySelector(`form[data-fst="form"][action="?_form=${form}"]`);

			// If 'form' given as an Element, search DOM upward for FST form element
			if (form instanceof Element) // Note: does not work across iframe's
				return form.closest('form[data-fst="form"]'); // Note: may return itself

			// No FST form found
			return null;
		}, {
			/***********************************************************************
			## fst.form.options (String name, Object options) {#fst-form-options}

			Register options for an FST form.

			- ***name***: FST form name
			- ***options***: Processing options
				- *before_submit*: Function called before submission. Receives form data, which it may modify, and may cancel submission by returning false. May be asynchronous. Optional.
				- *on_success*: Function called when the server reports successful submission. Receives the data returned by the server. Optional.
				- *on_failure*: Function called when the server reports unsuccessful submission, typically due to validation errors. Receives an object containing key/value pairs of error messages indexed by field name. Optional.
				- *on_cancel*: Function called when user cancels form submission. Receives no parameters.
				- *image_max*: Maximum image dimensions. Accepts a number, an object specifying width and/or height, or false to disable automatic resizing. Default: 1280.
				- *upload_max*: Optional maximum combined size of uploaded files, in bytes.
				- *wait*: Display the wait indicator during submission and, if *progress* is true, during file upload preparation. Default: true.
				- *progress*: Display actual upload progress using fst.progress(), default false;

			Functions specified for before_submit, on_success, on_failure, and on_cancel are called with the form element as their this context (when using regular functions rather than arrow functions).

			Default *before_submit* behavior calls fst.form.errors.clear() to clear existing error messages.

			Default *on_success* behavior calls fst.redirect.back(), or closes the dialog if the form is contained within a dialog.

			Default *on_failure* behavior calls fst.form.errors(), passing the error messages object returned by the server.

			Default *on_cancel* behavior calls fst.redirect.back(), or closes the dialog if the form is contained within a dialog.
			***********************************************************************/
			_options: { },
			options: (name, options) => {

				// Type checks
				if (typeof name != 'string' || name === '')
					throw new TypeError("fst.form.options(): 'name' must be a non-empty string");

				// TODO: Should this also check for undefined?
				if (options === null || typeof options != 'object' || Array.isArray(options))
					throw new TypeError("fst.form.options(): 'options' must be an object");

				// Validate option names
				const valid = [
					'before_submit', 'on_success', 'on_failure', 'on_cancel',
					'image_max', 'upload_max', 'wait', 'progress'
				];

				Object.keys(options).forEach(key => {
					if (!valid.includes(key))
						throw new TypeError(`fst.form.options(): Invalid option '${key}'`);
				});

				// Validate callback functions
				[ 'before_submit', 'on_success', 'on_failure', 'on_cancel' ].forEach(key => {
					if (options[key] !== undefined && typeof options[key] != 'function')
						throw new TypeError(`fst.form.options(): '${key}' must be a function`);
				});

				// Validate image_max
				if (options.image_max !== undefined && options.image_max !== false) {

					const valid_dimension = val => Number.isInteger(val) && val > 0;

					if (typeof options.image_max == 'number') {
						if (!valid_dimension(options.image_max))
							throw new TypeError("fst.form.options(): 'image_max' must be a positive integer");
					}
					else if (options.image_max === null || typeof options.image_max != 'object' || Array.isArray(options.image_max)) {
						throw new TypeError("fst.form.options(): 'image_max' must be a number, an object, or false");
					}
					else {
						const dimensions = Object.keys(options.image_max);
						if (!dimensions.length || dimensions.some(key => ![ 'width', 'height' ].includes(key)))
							throw new TypeError("fst.form.options(): 'image_max' must specify width and/or height");
						dimensions.forEach(key => {
							if (!valid_dimension(options.image_max[key]))
								throw new TypeError(`fst.form.options(): 'image_max.${key}' must be a positive integer`);
						});
					}
				}

				// Validate upload_max
				if (options.upload_max !== undefined && (!Number.isInteger(options.upload_max) || options.upload_max <= 0))
					throw new TypeError("fst.form.options(): 'upload_max' must be a positive integer");

				// Validate Boolean options
				[ 'wait', 'progress' ].forEach(key => {
					if (options[key] !== undefined && typeof options[key] != 'boolean')
						throw new TypeError(`fst.form.options(): '${key}' must be a Boolean`);
				});

				// Register options, preserving previously registered options
				fst.form._options[name] = {
					...(fst.form._options[name] || { }),
					...options
				};
			},

			/***********************************************************************
			## fst.form.error (String|Element form, String name, String message) {#fst-form-error}

			Error message for form field

			- ***form***: FST form name or element
			- ***name***: Field name
			- ***message***: Error message

			Populates the error message area for the given form field. This is
			the message area designated by the default FST formatting for a
			form. If the form is not generated using default formatting, the
			message area might not exist, in which no DOM updates are done.
			***********************************************************************/
			error: (form, name, message) => {

				// Type checks
				const frm = fst.form(form);
				if (!frm)
					throw new TypeError("fst.form.error(): 'form' must be a valid FST form");
				if (!(typeof name == 'string' || name instanceof String))
					throw new TypeError("fst.form.error(), 'name' must be a string");
				if (!(typeof message == 'string' || message instanceof String))
					throw new TypeError("fst.form.error(), 'message' must be a string");

				// Get error message area for the named field
				// Note that the error message might not be found if form is not default FST form formatting
				const err = frm.querySelector(`div[data-fst="form-controls-row"]:has([name="${CSS.escape(name)}"]) + div[data-fst="form-error"]`);

				// Add message to message area, if found
				if (err) {
					const div = document.createElement('div');
					div.textContent = message;
					err.append(div);
				}
			},

			/***********************************************************************
			## fst.form.errors (String|Element form, Object errors) {#fst-form-errors}

			Error message for form field

			- ***form***: FST form name or element
			- ***errors***: Object of error messages

			Populates the error message area for each name/value pair given
			in *errors*. The name given is interpreted as the name of an FST
			form field and the value is the error message.
			***********************************************************************/
			errors: Object.assign(
				(form, errors) => {

					// Type checks
					const frm = fst.form(form);
					if (!frm)
						throw new TypeError("fst.form.errors(): 'form' must be a valid FST form");
					if (errors === null || typeof errors != 'object' || Array.isArray(errors))
						throw new TypeError("fst.form.errors(), 'errors' must be an object");

					Object.entries(errors).forEach(([key, value]) => {
						fst.form.error(frm, key, value);
					});
				}, {
					/***********************************************************************
					## fst.form.errors.clear (String|Element form) {#fst-form-errors-clear}

					Clear FST form error messages

					- ***form***: FST form name or element

					Clears the error message areas for all fields in an FST-generated form.
					***********************************************************************/
					clear: (form) => {

						// Type checks
						const frm = fst.form(form);
						if (!frm)
							throw new TypeError("fst.form.errors(): 'form' must be a valid FST form");

						// Clear errors
						fst.form(form).querySelectorAll('div[data-fst="form-error"]').forEach((div, idx) => {
							div.replaceChildren();
						});
					}
				}
			),

			/***********************************************************************
			## fst.form.fname (Object obj) {#fst-form-fname}

			Return the name of the FST form containing the given object

			- ***obj***: A DOM element

			Given a DOM element, search the DOM upward to find the nearest FST form
			element, then returns the name of the form. If no such form element it
			found, returns null.
			***********************************************************************/
			// TODO: Could this be called just 'name'? Was 'fname' used due to a problem calling it 'name'?
			fname: obj => {

				// Type check
				if (!(obj instanceof Element))
					throw new TypeError("fst.form.fname(): 'obj' must be a DOM element");

				const frm = fst.form(obj);
				if (!frm)
					return null;

				const matches = frm.action.match(/\?_form=(\w+)/);
				if (matches === null)
					return null;

				return matches[1];
			},

			/***********************************************************************
			## fst.form.submit (String|object form) {#fst-form-submit}

			Submits the FST form with the given name or element

			- ***form***: FST form name or DOM element
			***********************************************************************/
			submit: form => { fst.form(form).requestSubmit(); },

		}
	),
	
	_form_data: (form, submitter = null) => {
		return new FormData(form, submitter);
	},

	_form_options: form => {

		const name = fst.form.fname(form);
		if (!name)
			throw new TypeError('fst._form_options(): Invalid FST form');

		return {
			before_submit: function () { fst.form.errors.clear(this); },
			on_success: function () {
				if (this.closest('dialog'))
					fst.dialog.close();
				else
					fst.redirect.back();
			},
			on_failure: function (errors) { fst.form.errors(this, errors); },
			on_cancel: function () {
				if (this.closest('dialog'))
					fst.dialog.close();
				else
					fst.redirect.back();
			},
			image_max: 1280,
			upload_max: null,
			wait: true,
			progress: false,
			...(fst.form._options[name] ?? { })
		};
	},

	_form_prepare: async (form, data, options) => {

		// Resize uploaded images, if requested
		if (options.image_max !== false) {

			for (const input of form.querySelectorAll('input[type="file"]')) {

				const files = input.files;
				if (!files.length)
					continue;

				const resized = await Promise.all(
					Array.from(files, file => fst._image_resize(file, options.image_max))
				);

				// Replace the original files in FormData
				data.delete(input.name);
				resized.forEach(file => {
					data.append(input.name, file, file.name);
				});
			}
		}

		// Invoke before_submit callback
		const result = await options.before_submit.call(form, data);

		// Check for cancellation
		if (result === false)
			return false;

		return data;
	},

	_form_response: async (form, response, options) => {
		if (response.valid)
			await options.on_success.call(form, response.data);
		else
			await options.on_failure.call(form, response.errors);
	},

	_form_send: async (form, data, options) => {

		// Send using fetch if upload progress is not requested
		if (!options.progress) {

			// Result from Controller (undefined until successful)
			let result;
		
			try {
				const response = await fetch(form.action, {
					method: 'POST',
					body: data
				});

				const text = await response.text();

				// Check HTTP status
				if (!response.ok)
					throw new FSTError('Server returned an HTTP error', {
						type: 'http',
						status: response.status,
						response: text
					});

				// Handle no-content response
				if (response.status === 204)
					result = null;

				// Parse JSON
				else {
					try {
						result = JSON.parse(text);
					}
					catch (err) {
						throw new FSTError('Server returned invalid JSON', {
							type: 'parse',
							status: response.status,
							response: text,
							cause: err
						});
					}
				}
			}
			catch (err) {
				if (err instanceof FSTError)
					throw err;

				throw new FSTError('Form submission failed', {
					type: 'network',
					cause: err
				});
			}

			return result;
		}

		// Otherwise, use XMLHttpRequest to monitor upload progress
		fst.wait.off();
		fst.progress();

		const xhr = new XMLHttpRequest();

		return new Promise((resolve, reject) => {

			xhr.upload.addEventListener('progress', evt => {
				if (evt.lengthComputable)
					fst.progress(Math.round((evt.loaded / evt.total) * 100));
			});

			xhr.addEventListener('load', () => {
				const text = xhr.responseText;

				if (xhr.status < 200 || xhr.status >= 300) {
					reject(new FSTError('Server returned an HTTP error', {
						type: 'http',
						status: xhr.status,
						response: text
					}));
					return;
				}

				try {
					resolve(xhr.status === 204 ? null : JSON.parse(text));
				}
				catch (err) {
					reject(new FSTError('Server returned invalid JSON', {
						type: 'parse',
						status: xhr.status,
						response: text,
						cause: err
					}));
				}
			});

			xhr.addEventListener('error', () => {
				reject(new FSTError('Network request failed', {
					type: 'network'
				}));
			});

			xhr.addEventListener('abort', () => {
				reject(new FSTError('Form submission aborted', {
					type: 'abort'
				}));
			});

			xhr.open('POST', form.action);
			xhr.send(data);

		}).finally(() => {
			fst.progress.off();
		});
	},
	
	/***********************************************************************
	## fst.progress (int percentage) {#fst-progress}

	Show/update progress overlay

	- ***percentage***: Percentage of progress, default 0
	
	Displays an overlay for showing progress (typically for form file uploads)
	and provides a visual of the percentage given.
	***********************************************************************/
	progress: Object.assign(
		percentage => {
			const prog = document.querySelector('div[data-fst="progress"]');
			prog.style.display = 'flex';
			const prog_bar = prog.querySelector('.progress-bar');
			const prog_pct = percentage ?? 0;
			prog_bar.innerHTML = `${prog_pct}%`;
			prog_bar.style.background = `linear-gradient(to right, #3498db ${prog_pct}%, white ${prog_pct}%)`;
		}, {
			/***********************************************************************
			## fst.progress.off () {#fst-progress-off}

			Hide the progress overlay
			***********************************************************************/
			off: () => {
				const prog = document.querySelector('div[data-fst="progress"]');
				prog.style.display = 'none';
			}
		}
	),
	
	/***********************************************************************
	## fst.redirect (String uri) {#fst-redirect}

	Redirects to the given location.

	- ***uri***: Relative or absolute URI

	Redirect the browser to the given location. The location may be absolute,
	in which case it is used as-is, or relative, in which case it is to be
	given relative to the application root (thus it corresponds to the FST
	controller arguments).
	***********************************************************************/
	redirect: Object.assign(
		uri => {
				// Type checks
				if (!(typeof uri == 'string' || uri instanceof String))
					throw new TypeError("fst.redirect(): 'uri' must be a string");

				window.location = fst.uri(uri);
			}, {

			/***********************************************************************
			## fst.redirect.back (int n) {#fst-redirect-back}

			Redirect to a browser history location.

			- ***n***: Number of pages to go back (default is 1)

			Redirect the browser to some number of pages in the browser history. If the
			number of pages is not given, redirects to the previous page.
			***********************************************************************/
			back: n => {
				// Type checks
				if (n !== undefined && !(Number.isInteger(n) && n > 0))
					throw new TypeError("fst.redirect(): 'n' must be a positive integer");

				n === undefined ? window.history.back() : window.history.go(-n);
			},

			/***********************************************************************
			## fst.redirect.home () {#fst-redirect-home}

			Redirects to the application home page.
			***********************************************************************/
			home: () => fst.redirect('')
		}
	),

	/***********************************************************************
	## fst.reload () {#fst-reload}

	Reload the current page.
	***********************************************************************/
	reload: () => window.location.reload(),
	
	/***********************************************************************
	## fst.replace (String uri) {#fst-replace}

	Replace the current page in history with the given location

	- ***uri***: Relative or absolute URI

	Redirect the browser to the given location, replacing the current page's
	location in the browser history.
	***********************************************************************/
	replace: Object.assign(
		uri => {
			window.location.replace(fst.uri(uri));
		}, {
			/***********************************************************************
			## fst.replace.home () {#fst-replace-home}

			Replace the current page in history with the home page
			***********************************************************************/
			home: () => fst.replace('')
		}
	),

	_image_resize: async (file, dimensions = 1280) => {

		// Only process supported raster image formats
		const supported = ['image/jpeg', 'image/png', 'image/webp'];

		if (!supported.includes(file.type.toLowerCase()))
			return file;

		// Determine maximum dimensions
		const max = typeof dimensions == 'number' ? { width: dimensions, height: dimensions } : dimensions;

		// Decode image
		let bitmap;

		try {
			bitmap = await createImageBitmap(file);

			// Determine scaling factor, preserving aspect ratio
			const scale = Math.min(
				1,
				max.width ? max.width / bitmap.width : 1,
				max.height ? max.height / bitmap.height : 1
			);

			// No resizing necessary
			if (scale === 1)
				return file;

			// Calculate new dimensions
			const width = Math.round(bitmap.width * scale);
			const height = Math.round(bitmap.height * scale);

			// Create an off-screen canvas
			const canvas = document.createElement('canvas');
			canvas.width = width;
			canvas.height = height;

			const ctx = canvas.getContext('2d');

			// Draw resized image
			ctx.drawImage(bitmap, 0, 0, width, height);

			// Convert canvas to Blob
			const blob = await new Promise((resolve, reject) => {
				canvas.toBlob(
					result => result ? resolve(result) : reject(new Error('Canvas image conversion failed')),
					file.type,
					0.85
				);
			});

			// Ensure browser produced the requested format
			if (blob.type !== file.type)
				return file;

			// Return resized image as a File
			return new File([blob], file.name, { type: blob.type, lastModified: file.lastModified });
		}
		catch (err) {
			console.warn(`Image resizing failed for ${file.name}:`, err);
			return file;
		}
		finally {
			bitmap?.close();
		}
	},

	/***********************************************************************
	## fst.trigger (String name, function fcn) {#fst-trigger}

	Registers a trigger function.

	- ***name***: Trigger name
	- ***fcn***: Trigger function

	Associates the given function with the given trigger name. Once a trigger
	is registered, following a link with href ?NAME cause the trigger function
	to be called.
	***********************************************************************/
	_triggers: Object.create(null),
	trigger: (name, fcn) => {

		// Type checks
		if (!(typeof name == 'string' || name instanceof String))
			throw new TypeError("fst.trigger(): 'name' must be a string");
		if (!(typeof fcn == 'function'))
			throw new TypeError("fst.trigger(): 'fcn' must be a function");

		fst._triggers[name] = fcn;
	},
	
	/***********************************************************************
	## fst.uri (String uri) {#fst-uri}

	Convert relative URI to absolute URI.

	- ***uri***: URI string (absolute or relative)
	- **Return**: An absolute URI string

	Converts relative URI strings to an absolute URI. Relative URI strings
	given to this function are assumed to be relative to the application's
	root, in which case the correct absolute URI is returned. If an absolute
	URI is given, the URI is returned unmodified.
	***********************************************************************/
	uri: uri => {

		// Type checks
		if (!(typeof uri == 'string' || uri instanceof String))
			throw new TypeError("fst.uri(): 'uri' must be a string");

		const absuri = /^(\w+:|\/|\?)/; // begins with protocol, '/', or '?'
		return absuri.test(uri) ? uri : (_approot ? _approot : '/') + uri;
	},

	/***********************************************************************
	## fst.wait () {#fst-wait}

	Displays a wait overlay with spinner

	Shows a window overlay with a spinner preventing user interaction with
	page elements. Call wait.off to remove the overlay.
	***********************************************************************/
	wait: Object.assign(
		() => {
			const wait = document.querySelector('div[data-fst="wait"]');
			wait.style.display = 'flex';
		}, {
			/***********************************************************************
			## fst.wait.off () {#fst-wait-off}

			Removes the wait overlay

			Removes the wait overlay created by fst.wait.
			***********************************************************************/
			off: () => {
				const wait = document.querySelector('div[data-fst="wait"]');
				wait.style.display = 'none';
			}
		}
	)
}

// Once DOM is loaded, add event handlers
window.addEventListener('DOMContentLoaded', () => {

	// Event handler for FST button click
	document.addEventListener('click', async evt => {

		// Check target for button, if no button then no action
		const btn = evt.target.closest('button');
		if (!btn)
			return;

		// Check if an FST form cancel button
		if ((btn.dataset.fst ?? '') == 'form-cancel') {
			evt.preventDefault();

			// Get the form
			const form = fst.form(btn.form);

			// Get form options
			const options = fst._form_options(form);

			// Call the form cancel callback
			await options.on_cancel.call(form);

			return;
		}

		// Check for FST button href
		const href = btn.dataset.fstHref ?? false;
		if (href) {
			evt.preventDefault();

			// If href begins with '?', check for and call trigger
			if (href.startsWith('?')) {

				// Determine the action
				const action = href.slice(1);

				// If a defined trigger, call the trigger function
				if (fst._triggers[action])
					fst._triggers[action].call(btn);

				// Else throw an error
				else
					throw new Error(`No trigger registered for action '${action}'`);
			}

			// Else assume a URI and redirect
			else
				fst.redirect(href);
		}
	});

	// Event handler for action A links
	document.addEventListener('click', evt => {

		// Search for A tag w/ action link
		const a = evt.target.closest('a[href^="?"]');
		if (!a)
			return;

		evt.preventDefault();

		// Get the action (follows "?")
		const action = a.getAttribute('href').slice(1);

		// If a defined trigger, call trigger function passing A element as context
		if (fst._triggers[action])
			fst._triggers[action].call(a);

		// Else throw an error
		else
			throw new Error(`No trigger registered for action '${action}'`);
	});
});

document.addEventListener('submit', async evt => {

	// Check whether this is an FST form
	const form = fst.form(evt.target);
	if (!form)
		return;

	evt.preventDefault();

	let options;

	try {

		// Get form options
		options = fst._form_options(form);

		// Display wait indicator
		if (options.wait)
			fst.wait();

		// Collect form data
		const data = fst._form_data(form, evt.submitter);

		// Prepare form data
		const prepared = await fst._form_prepare(form, data, options);

		// Stop if submission was cancelled
		if (prepared === false)
			return;

		// Check combined file size
		if (options.upload_max !== null) {
			const size = [...prepared.values()]
				.reduce((total, value) =>
					total + (value instanceof File ? value.size : 0), 0);

			if (size > options.upload_max)
				throw new FSTError('Combined file size exceeds upload_max', {
					type: 'upload'
				});
		}

		// Send request
		const response = await fst._form_send(form, prepared, options);

		// Process response
		await fst._form_response(form, response, options);
	}
	catch (err) {
		console.error('FST form submission failed:', err);
	}
	finally {
		// Remove wait indicator
		if (options?.wait)
			fst.wait.off();
	}
});

window.addEventListener('load', () => {

	// Create progress overlay
	const prog = document.createElement('div');
	prog.dataset.fst = 'progress';
	prog.style.display = 'none';
	prog.innerHTML = '<div class="progress-bar"></div>';
	document.body.appendChild(prog);

	// Create wait overlay
	const wait = document.createElement('div');
	wait.dataset.fst = 'wait';
	wait.style.display = 'none';
	wait.innerHTML = '<div class="spinner"></div>';
	document.body.appendChild(wait);

	// Create dialog element
	fst._dialog = document.createElement('dialog');
	fst._dialog_content = document.createElement('div');
	fst._dialog_controls = document.createElement('div');

	fst._dialog.dataset.fst = 'dialog';
	fst._dialog_content.dataset.fst = 'dialog-content';
	fst._dialog_controls.dataset.fst = 'dialog-controls';

	fst._dialog.append(fst._dialog_content);
	fst._dialog.append(document.createElement('hr'));
	fst._dialog.append(fst._dialog_controls);

	document.body.appendChild(fst._dialog);

	fst._dialog.addEventListener('close', () => {
		if (fst._dialog_resolve !== null) {
			const resolve = fst._dialog_resolve;
			fst._dialog_resolve = null;
			resolve(fst._dialog.returnValue);
		}
	});

	fst._dialog.addEventListener('cancel', event => {
		if (!fst._dialog_escape)
			event.preventDefault();
	});
	fst._dialog.addEventListener('keydown', event => {
		if (!fst._dialog_escape && event.key == 'Escape')
			event.preventDefault();
	});
});
