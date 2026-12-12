/***********************************************************************
# FST JavaScript Library

A JavaScript library providing client-side support for FST Framework
applications. This module includes support for fetch-based calls and form
submissions to the framework, as well as convenience functions for
modal dialogs.

This library is intended to replace fst-jquery.js and fst-jqueryui.js.
It is written in pure JavaScript; there is no need to include jQuery.

This is considered experimental in FST version 6.2.
***********************************************************************/

// FST Application Framework, Version 6.2
// Copyright (c) 2004-26, Norman Lippincott Jr, Saylorsburg PA USA
// All Rights Reserved
//
// The FST Application Framework, and its associated libraries, may
// be used only with the expressed permission of the copyright holder.
// Usage without permission is strictly prohibited.

// If browser back button was used, flush cache
(() => { window.onpageshow = evt => { if (evt.persisted) window.location.reload(); }; })();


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
	## fst.call (String name, Object opts) {#fst-call}

	Initiates a call to an FST Controller method

	- ***name***: Controller method name
	- ***options***: Call options:
		- *callback*: Callback function following the Call. Receives the server response as its argument.
		- *confirm*: Optional confirmation message. Call proceeds only if user responds in the affirmative.
		- *data*: Data to be passed to the Controller method.
		- *postprocess*: Function to be called after the callback function or user action to cancel upon confirmation. No arguments are passed.
		- *preprocess*: Function to be called prior to confirmation message and Call. Options are passed as the argument. Function may set up and/or options.
	***********************************************************************/
	call: Object.assign(
		async function (name, options) {

			// Type checks
			if (!(typeof name == 'string' || name instanceof String))
				throw new TypeError("fst.call(): 'name' must be a string");
			if (options && !(typeof options == 'object'))
				throw new TypeError("fst.call(): 'options' must be an object");

			// Set up options
			const opts = {
				callback: resp => { },
				confirm: null,
				data: { },
				postprocess: () => { },
				preprocess: opts => { },
				...fst.call._options['_default'],
				...(fst.call._options[name] ?? { }),
				...(options ?? { })
			};

			// Type checks on options
			try { fst.call.options._validate(opts); }
			catch (err) { throw new TypeError(`fst.call(): ${err.message}`); }

			// Call preprocess funciton passing options, which may be modified
			if (opts.preprocess.call(this, opts) === false)
				return false;

			// Type checks on options again, after preprocess
			try { fst.call.options._validate(opts); }
			catch (err) { throw new TypeError(`fst.call(): ${err.message}`); }

			// Handle confirmation if confirm option present
			if (opts.confirm) {
				fst.dialog.confirm(opts.confirm, confirmed => {
					if (confirmed)
						fst.call.call(this, name, {
							callback: opts.callback,
							confirm: null,
							data: opts.data,
							postprocess: opts.postprocess,
							preprocess: opts => { }
						});
					else
						opts.postprocess.call(this);
				});
				return;
			}

			try {
				// Send to server
				const response = await fetch(`?${name}`, {
					method: 'POST',
					headers: { 'Content-type': 'application/json' },
					body: JSON.stringify(opts.data)
				});

				// Error check
				if (!response.ok)
					throw new Error(`Call request failed, server status: ${response.status}`);

				if (response.status == 204) {
					// No response, send null to callback function
					opts.callback.call(this, null);
				}
				else {
					// Copy of response stream (for error checking)
					const response_clone = response.clone();

					// Parse the response and call the callback function
					const ct = response.headers.get('content-type');
					if (ct && ct.includes('application/json')) {
						// Response is JSON, send object to callback function
						try {
							const data = await response.json();
							opts.callback.call(this, data);
						}
						catch (jsonError) {
							// Failed to parse JSON response, log the response to the console
							const text = await response_clone.text();
							console.warn("Server did not return JSON. Raw output logged below:");
							console.log(text);
						}
					}
					else {
						const text = await response.text();
						if (ct && ct.includes('text/plain'))
							// Response is plain text, sent text to callback function
							opts.callback.call(this, text);
						else {
							// In event of server-side error, content type is 'text/html'
							console.warn("Server returned unexpected response. Raw output logged below:");
							console.error(text);
						}
					}
				}
			}
			catch (err) {
				console.error('Failed to communication with server:', err);
			}

			// Call the postprocess function
			opts.postprocess.call(this);
		}, {
			/***********************************************************************
			## fst.call.options (String name, Object opts) {#fst-call-callback}

			Register options for a Call handler.

			- ***name***: Controller method name
			- ***options***: Handler options (see fst-call)

			Registers default options to be associated with the given named
			Call handler. These options override the default options for
			calls specifically for the named handler, and may be overridden
			when calling fst.call.

			If opts is passed as null, options for the named Call handler are deleted.
			***********************************************************************/
			_options: { _default: { } },
			options: Object.assign(
				(name, options) => {

					// Type checks
					if (!(typeof name == 'string' || name instanceof String))
						throw new TypeError("fst.call.options(): 'name' must be a string");
					if (name == '_default')
						throw new TypeError("fst.call.options(): cannot set default options, use fst.call.options.default()");
					if (!(options === null || typeof options == 'object'))
						throw new TypeError("fst.call.options(): 'options' must be an object or must be specified as null");

					try { fst.call.options._validate(options); }
					catch (err) { throw new TypeError(`fst.call.options(): ${err.message}`); }

					if (options === null)
						delete fst.call._options[name];
					else
						fst.call._options[name] = options;
				}, {
					/***********************************************************************
					## fst.call.options.default (Object options) {#fst-call-callback}

					Register options for an Call handler.

					- ***options***: Default Call handler options (see fst-call)

					Registers default options to be associated with calls. Upon
					initiating a call, any options specified by the named Call
					method and/or by call to fst.call() will extend the default options.
					***********************************************************************/
					default: options => {

						// Type checks
						try { fst.call.options._validate(options); }
						catch (err) { throw new TypeError(`fst.form.options.default(): ${err.message}`); }

						if (options === null)
							fst.call._options['_default'] = { };
						else
							fst.call._options['_default'] = options;
					},

					_validate: options => {
						// Validate Call options object
						if (options.callback && !(typeof options.callback == 'function'))
							throw new TypeError("'callback' option must be a function");
						if (options.confirm && !(typeof options.confirm == 'string' || options.confirm instanceof String))
							throw new TypeError("'confirm' option must be a string");
						if (options.preprocess && !(typeof options.preprocess == 'function'))
							throw new TypeError("'preprocess' option must be a function");
						if (options.postprocess && !(typeof options.postprocess == 'function'))
							throw new TypeError("'postprocess' option must be a function");
					}
				}
			)
		}
	),
	
	/***********************************************************************
	## fst.content (String area) {#fst-content}

	Populate framework content area via Call

	- ***name***: Name of content area (from template), optional

	Sends a Call request to the framework, which produces HTML content to
	replace the content of the named content area in the page. The content
	area is an HTML element that was generated when the framework
	initially produced the page. If name is not given, replaces the
	content of the main content area.
	***********************************************************************/
	content: Object.assign(
		(name, options) => {

			// Type checks
			if (name !== undefined && !(typeof name == 'string' || name instanceof String))
				throw new TypeError("fst.content(): 'name' must be a string");
			if (options && !(typeof options == 'object'))
				throw new TypeError("fst.content(): 'options' must be an object");

			// Set up options
			const opts = {
				confirm: null,
				data: { },
				postprocess: () => { },
				preprocess: () => { },
				...fst.content._options['_default'],
				...(fst.content._options[name] ?? { }),
				...(options ?? { })
			};

			// Type checks on options
			try { fst.content.options._validate(opts); }
			catch (err) { throw new TypeError(`fst.content(): ${err.message}`); }

			// Check for valid content area
			if (!fst.content.element(name))
				throw new TypeError(`fst.content(): content area "${name}" is not valid`);

			// Call preprocess function passing options, which may be modified
			if (opts.preprocess.call(this, opts) === false)
				return;

			// Type checks on options again, after preprocess
			try { fst.content.options._validate(opts); }
			catch (err) { throw new TypeError(`fst.content(): ${err.message}`); }

			// Handle confirmation if confirm option present
			if (opts.confirm) {
				fst.dialog.confirm(opts.confirm, confirmed => {
					if (confirmed)
						fst.content.call(this, name, {
							confirm: null,
							data: opts.data(),
							postprocess: opts.postprocess,
							preprocess: opts => { }
						});
					else
						opts.postprocess.call(this);
				});
				return;
			}

			// Get content via call
			fst.call('_content', {
				callback: resp => fst.content.element(name).innerHTML = resp,
				data: { _content: name }
			});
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

				return document.querySelector(name ? `[data-fst="content-${name}"]` : '[data-fst="content"');
			},

			_options: { _default: { }},
			options: Object.assign(
				(name, options) => {
					fst.content._options[name] = options;

					// type checks
					if (!(typeof name == 'string' || name instanceof String))
						throw new TypeError("fst.content.options(): 'name' must be a string");
					if (name == '_default')
						throw new TypeError("fst.content.options(): cannot set default options, use fst.content.options.default()");
					if (!(options === null || typeof options == 'object'))
						throw new TypeError("fst.content.options(): 'options' must be an object")

					try { fst.content.options._validate(options); }
					catch (err) { throw new TypeError(`fst.content.options(): ${err.message}`); }

					if (options === null)
						delete fst.content._options[name];
					else
						fst.content._options[name] = options;
				} , {
					default: options => {

						// Type checks
						if (!(options === null || typeof options == 'object'))
							throw new TypeError("fst.content.options(): 'options' must be an object")
						try { fst.content.options._validate(options); }
						catch (err) { throw new TypeError(`fst.content.options(): ${err.message}`); }

						if (options === null)
							fst.content._options['_default'] = { };
						else
							fst.content._options[_default] = options;
					},

					_validate: options => {
						// Validate content options object
						if (options.confirm && !(typeof options.confirm == 'string' || options.confirm instanceof String))
							throw new TypeError("'confirm' option must be a string");
						if (options.preprocess && !(typeof options.preprocess == 'function'))
							throw new TypeError("'preprocess' option must be a function");
						if (options.postprocess && !(typeof options.postprocess == 'function'))
							throw new TypeError("'postprocess' option must be a function");
					}
				}
			)
		}
	),

	/***********************************************************************
	## fst.dialog (String html, Function callback, Array buttons, Object options) {#fst-dialog}

	Opens a modal dialog

	- ***html***: String, plain text or HTML, message to appear in dialog
	- ***options***: Dialog options:
	- ***callback***: Function, called upon dialog close
	- ***buttons***: Array, Strings for dialog buttons
	- ***options***: Object, options:
		- *escape*: Boolean, allow Escape key to close, default true

	Opens a modal dialog box, populating content with the provided HTML code,
	with buttons to close the dialog.
	
	The *buttons* array is to be supplied as an array of Strings, one for
	each button to appear. This may be explicitly given as null in which case
	no buttons will appear. If passed as null, the dialog can only be closed
	programatically.

	The *callback* function is called upon dialog close. Function receives
	one String argument, the text of the button used to close the dialog. If
	the dialog is closed using the Escape key, an empty string is passed.
	***********************************************************************/
	dialog: Object.assign(
		(html, callback, buttons, options) => {

			// Type checks
			if (!(typeof html == 'string' || html instanceof String))
				throw new TypeError("fst.dialog(): 'html' must be a string");
			if (!(typeof callback == 'function'))
				throw new TypeError("fst.dialog(): 'callback' must be a function");
			if (!(buttons === null || buttons instanceof Array))
				throw new TypeError("fst.dialog(): 'buttons' must be an array of strings");
			if (buttons)
				buttons.forEach(btn => {
					if (!(typeof btn == 'string' || btn instanceof String))
						throw new TypeError("fst.dialog(): 'buttons' must be an array of strings");
				});
			if (options && !(typeof options == 'object'))
				throw new TypeError("fst.dialog(): 'options' must be an object");

			// Apply default options
			const opts = { escape: true, ...(options ?? { }) }

			// Populate the dialog content
			fst._dialog_content.innerHTML = html;

			// Add the buttons
			if (buttons) {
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

			// Set up dialog close callback
			fst._dialog_callback = callback;

			// Prevent escape key?
			fst._dialog_escape = opts.escape;

			// Show the dialog
			fst._dialog.showModal();
		}, {
			/***********************************************************************
			## fst.dialog.alert (String html, Object options) {#fst-dialog-alert}

			Opens a modal alert/informational dialog box

			- ***html***: String, plain text or HTML, message to appear in dialog
			- ***options***: Object, options:
				- *button*: String, text to appear on close button, default "Close"
				- *callback*: Function, called upon dialog close
				- *escape*: Boolean, allow Escape key to close, default true

			Opens a modal dialog box, populating content with the provided message.
			Dialog box includes one button for closing the dialog.
			
			If *callback* is provided, it is called when the dialog box is closed.
			The button text is passed as an argument, or an empty string if closed
			using the Escape key.
			***********************************************************************/
			alert: (html, options) => {

				// Type checks
				if (!(typeof html == 'string' || html instanceof String))
					throw new TypeError("fst.dialog.alert(): 'html' must be a string");
				if (options && !(typeof options == 'object'))
					throw new TypeError("fst.dialog.alert(): 'options' must be an object");

				// Apply  default options
				const opts = {
					button: "Close",
					callback: () => { },
					escape: true,
					...(options ?? { })
				}

				// Type checks on options
				if (!(typeof opts.button == 'string' || opts.button instanceof String))
					throw new TypeError("fst.dialog.alert(): option 'button' must be a string");
				if (!(typeof opts.callback == 'function'))
					throw new TypeError("fst.dialog.alert(): option 'callback' must be a function");

				// Present the alert using fst.dialog
				fst.dialog(html, opts.callback, [ opts.button ], { escape: opts.escape });
			},

			/***********************************************************************
			## fst.dialog.close () {#fst-dialog-close}

			Closes the dialog box
			***********************************************************************/
			close: () => { fst._dialog.close(); },

			/***********************************************************************
			## fst.dialog.confirm (String message, Function callback, Object options) {#fst-dialog-confirm}

			Opens a modal confirmation dialog box

			- ***message***: String (text or HTML), message to appear in dialog
			- ***callback***: Function, called upon dialog confirmation
			- ***options***: Object, options:
				- button: String, text to appear on confirmation button, default "OK"
				- button_cancel: String, text to appear on cancel button, default "Cancel"
				- escape: Boolean, allow Escape key to close, default true

			Function *callback* is called when the dialog is closed. It is passed a
			single Boolean argument, true if dialog is closed withthe confirmation
			("OK") button, or false if closed with the cancel button or the Escape
			key.
			***********************************************************************/
			confirm: (html, callback, options) => {

				// Type checks
				if (!(typeof html == 'string' || html instanceof String))
					throw new TypeError("fst.dialog.confirm(): 'html' must be a string");
				if (!(typeof callback == 'function'))
					throw new TypeError("fst.dialog.confirm(): 'callback' must be a function");
				if (options && !(typeof options == 'object'))
					throw new TypeError("fst.dialog.confirm(): 'options' must be an object");

				// Apply default options
				const opts = {
					button: "OK",
					button_cancel: "Cancel",
					escape: true,
					...(options ?? { })
				};

				// Type checks on options
				if (!(typeof opts.button == 'string' || opts.button instanceof String))
					throw new TypeError("fst.dialog.confirm(): option 'button' must be a string");
				if (!(typeof opts.button_cancel == 'string' || opts.button_cancel instanceof String))
					throw new TypeError("fst.dialog.confirm(): option 'button_cancel' must be a string");

				// Present the confirmation using fst.dialog
				fst.dialog(html, btn => { callback(btn == opts.button); }, [ opts.button, opts.button_cancel ], { escape: opts.escape });
			},

			/***********************************************************************
			## fst.dialog.content (String name, Object options) {#fst-dialog-content}

			Opens a modal informational dialog box with Controller-provided content

			- ***name***: String, name of the content area
			- ***options***: Object, options:
				- *buttons*: Array of Strings for buttons, default ['Close']
				- *callback*: Function, called upon dialog close
				- *escape*: Boolean, allow Escape key to close, default true

			Opens a modal dialog box, populating content with HTML provided by
			the Controller.
			
			If *callback* is provided, it is called when the dialog box is closed.
			The button text is passed as an argument, or an empty string if closed
			using the Escape key.
			***********************************************************************/
			content: (name, options) => {

				// Type checks
				if (!(typeof name == 'string' || name instanceof String))
					throw new TypeError("fst.dialog.content(): 'name' must be a string");
				if (options && !(typeof options == 'object'))
					throw new TypeError("fst.dialog.content(): 'options' must be an object");

				const opts = {
					buttons: [ 'Close' ],
					callback: resp => { },
					data: { },
					escape: true,
					...(options ?? { })
				};

				// Type checks on options
				if (!(opts.buttons instanceof Array))
					throw new TypeError("fst.dialog.alert(): option 'buttons' must be an array");
				if (!(typeof opts.callback == 'function'))
					throw new TypeError("fst.dialog.alert(): option 'callback' must be a function");

				fst.call('_content', {
					data: {...opts.data, _content: name },
					callback: resp => {
						fst.dialog(resp, opts.callback, opts.buttons, opts);
					}
				});
			},

			/***********************************************************************
			## fst.dialog.form (String name, Object options) {#fst-dialog-form}

			Opens a dialog box with form content provided by the Controller. Content
			is assumed to include a form. Two buttons are provided, one to submit the
			form and another to cancel.

			- ***name***: String, name of the content area
			- ***options***: Object, options:
				- button: String, text to appear on submit button, default "OK"
				- button_cancel: String, text to appear on cancel button, default "Cancel"
				- *callback*: Function called after successful server form processing. Receives the server response as its argument.
				- *callback_fail*: Function called after failed server form processing. Receives the server response as its argument.
				- *data*: Data to be passed to the Framework for content retrieval
				- *escape*: Boolean, allow Escape key to cancel, default true
				- *progress*: Show progress indicator. Default is true if form has a file input, false otherwise.

			Upon successful form submission, the dialog is first closed then the function
			provided by *callback* is called. If unsuccessful, function *callback_fail*
			is called with the dialog remaining open.

			The cancel button closes the dialog without submitting the form. If *button_cancel*
			is provided as undefined or null, no cancel button is provided. However, if no
			cancel button, the dialog may still be closed with the escape key, unless
			*escape* os provided as false.
			***********************************************************************/
			form: (name, options) => {

				// Type checks
				if (!(typeof name == 'string' || name instanceof String))
					throw new TypeError("fst.dialog.content(): 'name' must be a string");
				if (options && !(typeof options == 'object'))
					throw new TypeError("fst.dialog.content(): 'options' must be an object");


				// Retrieve and update dialog content, show the dialog
				fst.call('_content', {
					callback: async resp => {

						// Populate the dialog content
						fst._dialog_content.innerHTML = await resp;

						// Ensure content contains a form
						const frm = fst._dialog_content.querySelector('form[data-fst="form"]');
						if (!frm)
							throw new Error("fst.dialog.form(): Dialog content does not include a form");

						// Apply default options
						const opts = {
							button: 'OK',
							button_cancel: 'Cancel',
							callback: resp => { },
							callback_fail: resp => { fst.form.errors(frm, resp.errors); },
							data: { },
							escape: true,
							...(options ?? { })
						};

						// Create OK and Cancel buttons
						const btn1 = document.createElement('button');
						btn1.textContent = opts.button;
						btn1.addEventListener('click', () => {
							// TODO: Consider 'this' context on callbacks?
							fst.form.submit(frm, {
								callback: async resp => {
									fst.dialog.close();
									opts.callback.call(frm, await resp);
								},
								callback_fail: async resp => { opts.callback_fail.call(frm, await resp); }
							});
						});
						const btn2 = opts.button_cancel ? document.createElement('button') : null;
						if (btn2 !== null) {
							btn2.textContent = opts.button_cancel;
							btn2.addEventListener('click', () => { fst.dialog.close(); });
						}

						// Populate the dialog controls
						const controls = document.createElement('div');
						controls.append(btn1);
						if (btn2 !== null)
							controls.append(btn2);
						fst._dialog_controls.replaceChildren(controls);
						fst._dialog.classList.remove('no-controls');

						// Show the dialog
						fst._dialog.showModal();
					},
					data: { _content: name }
				});
			}
		}
	),
	_dialog: null,
	_dialog_callback: null,
	_dialog_content: null,
	_dialog_controls: null,
	_dialog_escape: true,
	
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

			Registers default options to be associated with the given named
			FST form. These options override the default options for form
			submits specifically for the named form, and may be overridden.

			If *options* is passed as null, options for the named form are deleted.
			***********************************************************************/
			_options: { _default: { } },
			options: Object.assign(
				(name, options) => {

					// Type checks
					if (!(typeof name == 'string' || name instanceof String))
						throw new TypeError("fst.form.options(): 'name' must be a string");
					if (!(options === null || typeof options == 'object'))
						throw new TypeError("fst.form.options(): 'options' must be an object or must be specified as null");

					try { fst.form.options._validate(options); }
					catch (err) { throw new TypeError(`fst.form.options(): ${err.message}`) }

					if (options === null)
						delete fst.form._options[name];
					else
						fst.form._options[name] = options;
				}, {
					/***********************************************************************
					## fst.form.options.default (Object options) {#fst-form-options-default}

					Register default form options.

					- ***options***: Default form options (see fst-form-submit)

					Registers default options to be associated with forms. Upon
					submitting a form, any options specified for the named form
					action and/or by call to fst.form.submit() will extend the default
					options.
					***********************************************************************/
					default: options => {
						
						try { fst.form.options._validate(options); }
						catch (err) { throw new TypeError(`fst.form.options.default(): ${err.message}`) }
						
						if (options === null)
							fst.form._options['_default'] = { };
						else
							fst.form._options['_default'] = options;
					},

					_validate: options => {
						// Type checks on form options object
						if (options.callback && !(typeof options.callback == 'function'))
							throw new TypeError("'callback' option must be a function");
						if (options.callback_fail && !(typeof options.callback_fail == 'function'))
							throw new TypeError("'callback_fail' option must be a function");
						if (options.confirm && !(typeof options.confirm == 'string' || options.confirm instanceof String))
							throw new TypeError("'callback' option must be a function");
						if (options.preprocess && !(typeof options.preprocess == 'function'))
							throw new TypeError("'preprocess' option must be a function");
						if (options.postprocess && !(typeof options.postprocess == 'function'))
							throw new TypeError("'postprocess' option must be a function");
					}
				}
			),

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
				// Note that the error message might not be found if for is not default FST form formatting
				const err = frm.querySelector(`div[data-fst="form-controls-row"]:has([name="${name}"]) + div[data-fst="form-error"]`);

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
					if (!(typeof errors == 'object'))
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
			fname: obj => {

				// Type check
				if (!(obj instanceof Element))
					throw new TypeError("fst.form.name(): 'obj' must be a DOM element");

				const frm = fst.form(obj);
				const matches = frm.action.match(/\?_form=(\w+)/);
				return matches[1];
			},

			/***********************************************************************
			## fst.form.submit (String name, Object options) {#fst-form-submit}

			Submits the FST form with the given name

			- ***form***: FST form name or DOM element
			- ***options***: Form options
				- *callback*: Function called after successful server form processing. Receives the server response as its argument.
				- *callback_fail*: Function called after failed server form processing. Receives the server response as its argument.
				- *confirm*: Optional confirmation message. Form submission proceeds only if user responds in the affirmative.
				- *preprocess*: Function to be called prior to form submission. Options are passed as the argument. Function may set up and/or modify options.
				- *preprocess*: Function to be called after server form processing and callback (success or fail). Receives no arguments.
				- *progress*: Show progress indicator. Default is true if form has a file input, false otherwise.

			Submits the FST *form* element with the given name. Name is the name
			as assigned when created by the FST controller.
			***********************************************************************/
			submit: (form, options) => {

				// Type checks
				const frm = fst.form(form);
				if (!frm)
					throw new TypeError("fst.form.submit(): 'form' must be a valid FST form");
				if (options && !(typeof options == 'object'))
					throw new TypeError("fst.form.submit(): 'options' must be an object");

				// Get FST form name
				// const matches = frm.action.match(/\?_form=(\w+)/);
				// const fname = matches[1];
				const fname = fst.form.fname(frm);

				// Set up form options
				const opts = {
					preprocess: opts => { },
					callback: resp => { fst.redirect.back(); },
					callback_fail: resp => { fst.form.errors(frm, resp.errors); },
					confirm: null,
					postprocess: () => { },
					progress: frm.querySelector('input[type="file"]') !== null, // Form has a file input
					...fst.form._options['_default'],
					...(fst.form._options[fname] ?? { }),
					...(options ?? { })
				};

				// Type checks on options
				try { fst.form.options._validate(opts); }
				catch (err) { throw new TypeError(`fst.form.submit(): ${err.message}`); }

				// Call preprocessor function (if returns false, quit)
				if (opts.preprocess.call(frm, opts) === false)
					return;

				// Type checks on options, again after preprocess
				try { fst.form.options._validate(opts); }
				catch (err) { throw new TypeError(`fst.form.submit(): ${err.message}`); }

				// If confirm option, get confirmation response
				if (opts.confirm) {
					fst.dialog(opts.confirm, ret => {
							// If confirmed, re-submit w/o preprocess or confirm
							if (ret == 'OK')
								fst.form.submit(form, {
									callback: opts.callback,
									callback_fail: opts.callback_fail,
									confirm: null,
									postprocess: opts.postprocess,
									preprocess: () => { },
									progress: opts.progress
								});
							// Not confirmed, call postprocess
							// TODO: re-think postprocess after cancelling submit
							else
								opts.postprocess.call(frm);
						}, [ 'OK', 'Cancel' ]);
					return;
				}

				// Clear form errors
				fst.form.errors.clear(frm);

				// Create request object
				const xhr = new XMLHttpRequest();

				// If progress option, set up progress indicator
				if (opts.progress) {

					// Show progress overlay
					fst.progress();

					// Monitor upload progress
					xhr.upload.addEventListener('progress', evt => {
						if (evt.lengthComputable)
							fst.progress(Math.round((evt.loaded / evt.total) * 100));
					});
				}

				// Handle server response (when upload completes)
				xhr.addEventListener('load', () => {
					if (xhr.status >= 200 && xhr.status < 300) {
						try {
							// Get FST form submit response
							const resp = JSON.parse(xhr.responseText);
							// Call callback function if validation success, or callback_fail if errors
							resp.valid ? opts.callback.call(frm, resp) : opts.callback_fail.call(frm, resp);
						}
						catch (err) {
							// TODO: show alert box w/ error???
							console.error('Could not parse JSON response:', err);
							console.error(xhr.responseText);
						}
						finally {
							// Hide progress (if requested) and call postprocess function, even if errors
							if (opts.progress)
								fst.progress.off();
							opts.postprocess.call(frm);
						}
					}
					else {
						console.error('Server error status:', xhr.status);
					}
				});

				// Handle network failures
				xhr.addEventListener('error', () => {
					// TODO: show alert box w/ error???
					console.error('Network transaction failed.');
				});

				// Get the form data and send the request
				// const data = new FormData(frm);
				// xhr.open('POST', frm.action);
				// xhr.send(data);

				// Prepare form data, resizing images as necessary
				fst.form._prepareFormData(frm, 1200)
					.then(data => {
						xhr.open('POST', frm.action);
						xhr.send(data);
					})
					.catch(err => {
						console.error('Could not prepare form data:', err);

						if (opts.progress)
							fst.progress.off();

						opts.postprocess.call(frm);
					});
			},

			/***********************************************************************
			## fst.form._prepareFormData (HTMLFormElement form, Number maxDimension)

			Creates FormData from a form, resizing eligible image uploads
			before adding them to the resulting FormData object.
			***********************************************************************/
			_prepareFormData: async (frm, maxDimension = 1200) => {

				// Get the original form data
				const original = new FormData(frm);

				// Get all entries
				const entries = [...original.entries()];

				// Cache resized files in case the same File occurs more than once
				const resized = new Map();

				// Process all entries
				const processed = await Promise.all(
					entries.map(async ([name, value]) => {

						// Ignore ordinary form fields and empty file inputs
						if (!(value instanceof File) || value.size === 0)
							return [name, value];

						// Resize each unique file only once
						if (!resized.has(value))
							resized.set(value, fst.form._resizeImage(value, maxDimension));

						return [name, await resized.get(value)];
					})
				);

				// Rebuild FormData, preserving entry order and filenames
				const data = new FormData();

				processed.forEach(([name, value]) => {
					if (value instanceof File)
						data.append(name, value, value.name);
					else
						data.append(name, value);
				});

				return data;
			},

			/***********************************************************************
			## fst.form._resizeImage (File file, Number maxDimension)

			Resize an image if either dimension exceeds maxDimension.
			Returns a new File object, or the original file if resizing
			is unnecessary or cannot be performed.
			***********************************************************************/
			_resizeImage: async (file, maxDimension = 1280) => {

				// Only process supported raster image formats
				const supported = ['image/jpeg', 'image/png', 'image/webp'];

				if (!supported.includes(file.type.toLowerCase()))
					return file;

				// Decode image
				let bitmap;

				try {
					bitmap = await createImageBitmap(file);

					// Determine whether resizing is necessary
					const scale = Math.min(1, maxDimension / bitmap.width, maxDimension / bitmap.height);

					if (scale === 1)
						return file;

					// Calculate new dimensions, preserving aspect ratio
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
							result => result ? resolve(result) : reject(
								new Error('Canvas image conversion failed')
							),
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
		}
	),
	
	/***********************************************************************
	## fst.notify (String html, Object options) {#fst-notify}

	Displays a notification message, with fade-out

	- ***html***: Content to be displayed in notification area
	- ***options***: Notification options:
		- *delay*: Time to wait (milliseconds) before fade-out begins (default 2000)
		- *duration*: Time (milliseconds) over which fade-out occurs (default 3000)
	
	Displays a notification on the screen. The notification appears in the center
	of the window, remains for the time indicated by *delay*, then fades out over
	the time indicated by *duration*. If *duration* is specified as zero, disappears
	immediately following *delay*. If *duration* is specified as null, message
	remains on-screen until a click event occurs on the document. In all cases,
	a click event on the document immediately causes the notification to disappear.
	***********************************************************************/
	_notify: null,
	_notify_options: { },
	notify: Object.assign(
		(msg, options) => {

			// Set up notification options
			const opts = {
				class: '',
				delay: 2000,
				duration: 3000,
				...fst._notify_options,
				...(options ?? { })
			};

			// Reset any active animation if triggered again before finishing
			fst._notify.getAnimations().forEach(anim => anim.cancel());

			// Set up notification content
			fst._notify.innerHTML = msg;

			// Show the notification element
			fst._notify.style.display = 'block';
			fst._notify.style.opacity = '1';

			// Fade out element, then hide it
			if (opts.duration != null) {
				const animation = fst._notify.animate(
					[ { opacity: 1 }, { opacity: 0 } ],
					{ delay: opts.delay, duration: opts.duration, easing: 'ease-out', fill: 'forwards' });
				animation.onfinish = () => { fst._notify.style.display = 'none'; };
			}
		}, {
			/***********************************************************************
			## fst.notify.options (Object options) {#fst-notify-options}

			Sets default options for fst.notify

			- ***options***: Notification options:
				- *delay*: Time to wait (milliseconds) before fade-out begins (default 2000)
				- *duration*: Time (milliseconds) over which fade-out occurs (default 3000)
			***********************************************************************/
			options: opts => { fst._notify_options = opts; }
		}
	),
	
	/***********************************************************************
	## fst.progress (int percentage) {#fst-progress}

	Show/update progress overlay

	- ***percentage***: Percentage of progress, default 0
	
	Displays an overlay for showing progress (typically for form file uploads)
	and provides a visual of the percentage given.
	***********************************************************************/
	progress: Object.assign(
		percentage => {
			const prog = document.querySelector('div[data-fst="progress"');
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
				const prog = document.querySelector('div[data-fst="progress"');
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
					throw new TypeError("fst.redirect(): 'html' must be a string");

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
				if (n && !(typeof uri == 'string' || uri instanceof String))
					throw new TypeError("fst.redirect(): 'html' must be a string");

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
	
	/***********************************************************************
	## fst.trigger (String name, function fcn) {#fst-trigger}

	Registers a trigger function.

	- ***name***: Trigger name
	- ***fcn***: Trigger function

	Associates the given function with the given trigger name. Once a trigger
	is registered, following a link with href ?NAME cause the trigger function
	to be called (by default, triggers initiate a Call). Passing null
	as the function deletes the previously registered trigger.
	***********************************************************************/
	_triggers: [],
	trigger: (name, fcn) => {

		// Type checks
		if (!(typeof name == 'string' || name instanceof String))
			throw new TypeError("fst.trigger(): 'name' must be a string");
		if (!(typeof fcn == 'function'))
			throw new TypeError("fst.trigger(): 'fcn' must be a function");

		if (fcn === null)
			delete fst._triggers[name];
		else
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

		var absuri = /^(\w+:|\/|\?)/; // begins with protocol, '/', or '?'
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

// window.addEventListener('DOMContentLoaded', () => {
// 	console.log('DOM is fully built.');

// 	document.querySelectorAll('form').forEach((frm, idx) => {
// 		frm.addEventListener('input', () => {
// 			fst.dirty = true;
// 		});
// 		frm.addEventListener('submit', () => {
// 			fst.dirty = false;
// 		});
// 	});
// });

// Once DOM is loaded, add event handlers
window.addEventListener('DOMContentLoaded', () => {

	// Event handler for FST button click
	document.addEventListener('click', evt => {

		// Check target for button, if no button then no action
		const btn = evt.target.closest('button');
		if (!btn)
			return;

		// Check if an FST form cancel button
		if ((btn.dataset.fst ?? '') == 'form-cancel') {
			evt.preventDefault();

			// Get form name
			const fname = fst.form.fname(btn);

			// If a cancel handler is defined, call it
			if (fst.form._options[fname] && fst.form._options[fname].cancel)
				fst.form._options[fname].cancel();
			// Else redirect back
			else
				fst.redirect.back();
		
			return;
		}

		// Check for FST button href
		const href = btn.dataset.fstHref ?? false;
		if (href) {
			evt.preventDefault();

			// If href begins with '?', process FST action
			if (href.substr(0, 1) == '?') {

				// Determine the action
				const action = href.substr(1);

				// If a defined trigger, call the trigger function
				if (fst._triggers[action])
					fst._triggers[action].call(evt.target);

				// Else initiate a Call
				else {
					// Gather any data, removing any FST-related attributes
					const data = { ...evt.target.dataset };
					const re = /^fst([A-Z]|$)/;
					Object.keys(data).forEach(key => {
						if (re.test(key))
							delete data[key];
					});
					fst.call(href, { data: data });
				}
			}

			// Else assume a URI and redirect
			else
				fst.redirect(href);
		}
	});

	// Event listener to hide notification on click
	document.addEventListener('click', () => { fst._notify.style.display = 'none'; });

	// Event handler for action A links
	document.addEventListener('click', evt => {

		// Search for A tag w/ action link
		const a = evt.target.closest('a[href^="?"]');
		if (!a)
			return;

		evt.preventDefault();

		// Get the action (follows "?")
		const action = a.getAttribute('href').substr(1);

		// If a defined trigger, call trigger function passing A element as context
		if (fst._triggers[action]) {
			fst._triggers[action].call(a);
			return;
		}

		// Get dataset from target, removing FST-specific attributes
		const data = { ...a.dataset };
		const re = /^fst([A-Z]|$)/;
		Object.keys(data).forEach(key => {
			if (re.test(key))
				delete data[key];
		});

		// Initiate Call
		fst.call(action, { data: data });
	});
});

// document.addEventListener('input', evt => {
// 	const frm = fst.form(evt.target);
// 	if (frm.dataset.fst == 'form')
// 		frm.dataset.fstModified = 'modified';
// });

document.addEventListener('submit', async evt => {

	// If an FST-generated form, handle form submission via fst.form.submit
	if (evt.target.dataset.fst && evt.target.action && evt.target.dataset.fst == 'form' && evt.target.action.match(/\?_form=\w+$/)) {
		evt.preventDefault();
		fst.form.submit(evt.target);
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

	// Create notify element
	fst._notify = document.createElement('div');
	fst._notify.dataset.fst = 'notify';
	document.body.appendChild(fst._notify);

	fst._dialog.addEventListener('close', () => {
		if (fst._dialog_callback !== null)
			fst._dialog_callback(fst._dialog.returnValue)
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

// window.addEventListener('beforeunload', (evt) => {
// 	// if (fst.form._modified) {
// 		evt.preventDefault();
// 		evt.returnValue = ''; // Legacy browser compatibility
// 	// }
// });
