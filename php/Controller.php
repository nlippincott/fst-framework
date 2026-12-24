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
 * FST Controller, base class.
 *
 * A page controller must be derived from this class and must override
 * the *init* method. A controller may also set member variables *template*
 * and *title* to indicate the page template and page title respectively.
 */
abstract class Controller {

	/**
	 * Request data object.
	 * 
	 * An object representing data passed to the controller via client-side
	 * actions (POST method). For regular page requests (GET method), value
	 * is null.
	 */
	public ?object $data = null;

	/**
	 * Template name.
	 *
	 * This is used by the Template Engine during page generation. Controllers
	 * derived from this class should set this variable as appropriate if
	 * a template other than "default" should be used.
	 */
	public string $template = "default";

	/**
	 * Page title.
	 *
	 * This is used by the Tempalte Engine for the page title. Also, content
	 * areas may use this in output. Controllers derived from this class
	 * should set this variable as appropriate.
	 */
	public string $title = "FST Framework Application";

	// Registered callables (via fst.js). This is used by the Controller class
	// to map calls from JS function fst.call to a Controller function.
	// Callables are resistered using the "callable" method.
	/** @ignore */
	private array $_callables = [];

	// Registered forms for use with the form processor.
	// This is used by the Controller class for processing forms. Forms are
	// registered using the "form" method. The Controller class provides
	// automatically-called methods for initializing, validating, and
	// processing forms.
	/** @ignore */
	private array $_forms = [];

	/**
	 * Perform controller initialization.
	 *
	 * This is called by the framework to initialize the controller after
	 * its instantiation. Derived classes must override this method.
	 */
	abstract public function init () : void;

	/**
	 * Get the controller action.
	 *
	 * The action is passed on the URI as the first $_GET argument name.
	 * If no $_GET arguments, returns an empty string.
	 *
	 * @return string Action name
	 */
	final protected function action () : string { return Framework::action(); }

	/**
	 * Get positional controller argument.
	 *
	 * Controller arguments are passed in the URI, preceeding $_GET arguments
	 * if any are defined. Controller arguments are separated by slashes.
	 * If the framework configuration parameter 'shift' is set, this vector
	 * is adjusted accordingly. If there is no argument at the given index,
	 * an empty string is returned.
	 *
	 * @todo Fix the description, not correct for position argument
	 * @param int $idx Index of the controller argument
	 * @return string Argument value
	 */
	final protected function arg (int $idx) : string { return Framework::arg($idx); }

	/**
	 * @brief Get controller argument string.
	 *
	 * The controller argument string is the path portion of the URI
	 * without the leading slash, and compensated for shifting.
	 *
	 * @return string Argument string value
	 */
	final protected function args () : string { return Framework::args(); }

	/**
	 * Get controller argument vector.
	 *
	 * Gets the controller argument string split out into its individual
	 * components. If arguments have been shifted, the number of shifted
	 * arguments are removed from the vector.
	 * 
	 * @return string[] Array of controller argument strings
	 */
	final protected function argv () : array { return Framework::argv(); }

	/**
	 * Register a callable method
	 * 
	 * Registers a Controller method as being callable when using the
	 * client-side fst.js library.
	 * 
	 * @param string $name The callable name on the client side
	 * @param string $fcn The Controller method name, defaults to $name
	 */
	final public function callable (string $name, ?string $fcn = null) : void {
		if ($fcn === null)
			$fcn = $name;
		if (!method_exists($this, $fcn))
			throw new UsageException("Callable function is not defined: $fcn");
		$this->_callables[$name] = $fcn ?? $name;
	}

	/**
	 * @brief Get controller name.
	 * 
	 * @return string Name of the current controller
	 */
	final public function ctrl () : string { return Framework::ctrlname(); }

	/**
	 * Creates a form and registers it for use with the form handler.
	 *
	 * Creates a form to be used with the controller's form handler. The
	 * handler name is used to determine controller methods that will be
	 * automatically called by the form handler. The ID is used as both the
	 * ID in the HTML DOM (when output as content) and as the member variable
	 * name within the controller. If an ID is not supplied, the handler name
	 * is used.
	 * 
	 * @param string $name Form handler name
	 * @param string $id Form ID
	 * @param string $class Form class
	 */
	final protected function form (string $name, ?string $id=null, string $class='FST\Form') : void {

		if (!preg_match('/^[a-z]\w*$/i', $name))
			throw new UsageException("Invalid form name: $name");
		if ($id && !preg_match('/^[a-z]\w*$/i', $id))
			throw new UsageException("Invalid form id: $id");
		if (!class_exists($class))
			throw new UsageException("Form class not found: $class");

		if (!$id) $id = $name;

		$this->$id = $this->_forms[$name] = new $class($id, "_form=$name");
		if (!is_a($this->$id, 'FST\Form'))
			throw new UsageException("Class $class is not derived from FST\\Form");

		$method = "form_$name";
		if (method_exists($this, $method))
			$this->$method($this->$id);
	}

	/**
	 * Exit with a 404 Not Found header.
	 *
	 * Sends a 404 Not Found header to the client and exits. This may be
	 * called from the controller's init function to indicate that the
	 * resource requested was not found. The end user will experience
	 * a 404 error, and no output from the application.
	 */
	protected function notfound () : void { Framework::header_404(); }

	/**
	 * Redirect to another controller or web page.
	 *
	 * Sends header to change the location to the given URI. If the URI is
	 * absolute or includes a protocol, it is used as-is. Otherwise, it is
	 * converted to an absolute URI via the uri function.
	 *
	 * The controller exits immediately after sending the header.
	 *
	 * This function throws an error if called when the request method is
	 * other than GET.
	 * 
	 * @param string $uri Controller argument string or URI
	 */
	protected function redirect (string $uri='') : void {
		$method = $_SERVER['REQUEST_METHOD'];
		if ($method != 'GET')
			throw new UsageException("Cannot redirect for request method $method.");
		header('Location: ' . Framework::uri($uri));
	}

	// Invoke the Call handler specified by the callable name (final).
	// This is called by the framework when the controller is instantiated
	// as a result of a client-side action (either by fst.call() or
	// fst.content() in fst.js, or a form submission).
	final public function _invoke_call_handler () : void {

		// Get client-side callable name
		$name = $this->action();

		// Check for build-in callable.
		if (in_array($name, ['_content', '_form']))
			$ret = $this->$name();
		// Else check for defined callable.
		else if (array_key_exists($name, $this->_callables))
			$ret = $this->{$this->_callables[$name]}();
		// If no handler, throw an error
		else
			throw new UsageException("Controller callable '$name' is not defined");

		// Encode return value as JSON
		$json = json_encode($ret, JSON_THROW_ON_ERROR);

		// Send JSON response
		header('Content-type: application/json; charset=utf-8');
		print $json;
	}

	// Invoke the content preprocessor (final).
	// This is called by the framework just prior to rendering content in
	// a template. This may be called in page generation or Ajax context.
	/** @ignore */
	final public function _invoke_content_preprocessor ($content=null) : ?string {
		$method = $content ? "content_$content" : 'content';
		return method_exists($this, $method) ? $this->$method() : null;
	}

	// Invoke the form handler.
	//
	// This is called by the framework when a form is submitted via Ajax with
	// "_form" as its action.
	/** @ignore */
	final public function _invoke_form_handler () : array {

		// Get name of form handler
		$name = $_GET['_form'];

		// Get the form
		if (!isset($this->_forms[$name]))
			throw new UsageException("Form not defined: $name");
		$form = $this->_forms[$name];

		// Validate form. First, calls validate method on form which validates
		//	according to control rules. Second, if valid according to default
		//	control rules and the controller defines a validation method for
		//	the form, call it. If that method returns a value, the form is
		//	valid that value is true. If, however, that method does not return
		//	a value (return value is null), successful validation is determined
		//	by the error count on the form (this behavior is new in version
		//	5.1).
		$method = "form_{$name}_validate";
		$valid = $form->validate() ?  (method_exists($this, $method) ? $this->$method($form) : true) : false;
		if ($valid === null)
			$valid = !$form->error_count();

		// Successful form submission...
		if ($valid) {
			$method = "form_{$name}_submit";
			return [
				'name'=>$name,
				'valid'=>true,
				'errors'=>false,
				'data'=>method_exists($this, $method) ? $this->$method($form) : null,
			];
		}

		// Failed form submission...
		$method = "form_{$name}_submit_fail";
		return [
			'name'=>$name,
			'valid'=>false,
			'errors'=>$form->errors(),
			'data'=>method_exists($this, $method) ? $this->$method($form) : null,
		];
	}

	// Invoke the page preprocessor (final).
	// This is called by the framework just prior to generating a page. This
	// will only be called in page generation context.
	/** @ignore */
	final public function _invoke_page_preprocessor () : void {
		$preprocessor = method_exists($this, 'page') ? 'page' : null;
		if ($preprocessor)
			$this->$preprocessor();
	}

	// Built-in callable for producing dynamic content (final).
	/** @ignore */
	final public function _content () : string {

		// Get name of content area
		$name = $this->data->_content ?? null;

		// Invoke content preprocessor
		$pre = $this->_invoke_content_preprocessor($name);

		// Produce requested content based on preprocessor result
		if ($pre === null) { // Default content file
			$fname = Framework::config('content') . '/' . Framework::ctrlname() . ($name ? "_$name.php" : '.php');
			ob_start();
			Framework::content($fname);
			$content = ob_get_clean();
		}
		else if (is_string($pre)) { // Named content file, or raw HTML
			if (substr($pre, 0, 1) == '<') // Raw HTML
				$content = $pre;
			else { // Named content file
				$fname = Framework::config('content') . '/' . "$pre.php";
				ob_start();
				Framework::content($fname);
				$content = ob_get_clean();
			}
		}
		else if (is_object($pre)) // Object
			$content = "$pre";
		else // No content
			$content = null;

		return "$content";
	}

	// Built-in callable for processing registered forms (final).
	/** @ignore */
	final public function _form () : array { return $this->_invoke_form_handler(); }
}
