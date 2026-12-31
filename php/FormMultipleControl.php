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
 * Form control for multiple selection from a number of options.
 *
 * This control is used to select from a number of pre-defined options. The
 * control allows for multiple selections. Data value returned from this
 * control is, by default, an array of selected values.
 * Optionally, a string may be returned with values separated
 * by newline characters.
 */
class FormMultipleControl extends FormControl {

	/** @ignore */
	private ?bool $assoc = null;
	/** @ignore */
	private bool $check = false;
	/** @ignore */
	private bool $implode = false;
	/** @ignore */
	private array $options = [];
	/** @ignore */
	private array $value = [];

	/**
	 * Control constructor.
	 *
	 * Calls the base class constructor and
	 * performs additional required initialization.
	 *
	 * @param object $form Form object to which control is attached
	 * @param string $name Control name ("name" attribute in HTML)
	 * @param string $label Control label (or other value, see description)
	 */
	public function __construct (Form $form, string $name, string $label='') {
		parent::__construct($form, $name, $label);
		$this->attr('data-fst', 'form-control-multiple');
		$this->attr('multiple', 'multiple');
		$this->attr('name', $name . '[]');
	}

	/**
	 * Get HTML code.
	 *
	 * @return string HTML code
	 */
	public function __toString () : string {

		ob_start();

		if ($this->check) {
			print '<div' . Framework::attr([ 'id'=>$this->attr['id'], 'data-fst'=>'form-control-multiple', 'data-fst-name'=>$this->attr['name'] ]) . '>';

			$attr = [ 'data-fst'=>'form-control-multiple-option', 'name'=>$this->attr['name'], 'type'=>'checkbox' ];

			$cnt = 0;
			foreach ($this->options as $k=>$v) {
				print '<div>';
				$attr['id'] = $this->attr['id'] . '-' . ++$cnt;
				$attr['value'] = $this->assoc ? $k : $v;
				if (array_search($attr['value'], $this->value) !== false)
					$attr['checked'] = 'checked';
				else if (isset($attr['checked']))
					unset($attr['checked']);
				print '<input' . Framework::attr($attr) . ' />';
				print '<label for="' . $attr['id'] . '">' .
					htmlspecialchars($v) . '</label>';
				print '</div>';
			}

			print '</div>';
		}
		else {
			// Generate native multiple selection control
			print '<select' . Framework::attr($this->attr) . '>';

			foreach ($this->options as $k=>$v) {

				$label = $v;
				$value = $this->assoc ? $k : $v;

				print '<option value="' . htmlspecialchars($value) . '"';
				if (array_search($value, $this->value) !== false)
					print ' selected="selected"';
				print '>' . htmlspecialchars($label) . '</option>';
			}
			print '</select>';
		}

		return ob_get_clean();
	}

	/**
	 * Generate control as multiple checkboxes.
	 *
	 * If $check is true, causes the control to be generated as multiple
	 * checkbox controls rather than the native multiple selection control.
	 *
	 * @param bool $check Generate as checkboxes (default true)
	 * @return FormMultipleControl This FormControl object
	 */
	public function checkbox ($check=true) : FormMultipleControl
		{ $this->check = $check; return $this; }

	/**
	 * Get value of selected option.
	 *
	 * By default, returns an array of the selected values. If the implode
	 * option is set, returns a string of the selected values separated by
	 * newlines.
	 *
	 * @return string[]|string Array or string containing the selected values
	 */
	public function data () : string|array {
		$val = isset($_POST[$this->name()]) ? $_POST[$this->name()] : [];
		return $this->implode ? implode("\n", $val) : $val;
	}

	/**
	 * Get error message associated with this control.
	 *
	 * @return Error message string, or false if no error
	 */
	public function error () : ?string {
		return $this->is_required() && !($this->implode ? strlen($this->data()) : count($this->data())) ? 'Value required' : null;
	}

	/**
	 * Set initial value for the control.
	 *
	 * This function accepts a scalar value or an array. If a scalar value,
	 * that value supplied becomes an initially selected value in the control.
	 * This function may be called multiple times with a scalar value to
	 * initially select multiple values. If, however, an array is passed,
	 * the values in the array are used as the initially selected values, and
	 * the values supplied by any previous calls are discarded.
	 *
	 * @param mixed $val Initial value, or array of initial values
	 * @return FormMultipleControl This FormControl object
	 */
	public function init (mixed $val) : FormMultipleControl {
		if (is_array($val))
			$this->value = $val;
		else
			$this->value[] = $val;
		$this->value = is_array($val) ? $val : array_map('trim', explode("\n", trim($val)));
		return $this;
	}

	/**
	 * Cause control value to be returned as string.
	 *
	 * This function controls the behavior of the return value of the data
	 * method. By default, the data method returns an array of values
	 * selected. If this function is called passing true (default), then
	 * the values selected will be imploded (PHP implode function) with
	 * newline characters and returned as a string.
	 *
	 * @param bool $implode Set data method to return imploded values
	 * @return FormMultipleControl This FormControl object
	 */
	public function implode (bool $implode=true) : FormMultipleControl
		{ $this->implode = $implode; return $this; }

	/**
	 * Get control name.
	 *
	 * This overrides the default function by trimming '[]' off the name
	 * attribute.
	 *
	 * @return string Control name
	 */
	public function name () : string { return substr($this->attr['name'], 0, -2); }

	/**
	 * Set available options for the control.
	 *
	 * Defines the options that are available for the control. Parameter $opt
	 * contains the data to be used as the values and descriptions for the
	 * options. The interpretation of this parameter depends on parameter
	 * $type.
	 *
	 * Available values for $assoc are as follows:
	 *	- true - An associative array is given. The array key values are
	 *		used for the options values and the array values are used for the
	 *		option descriptions.
	 *	- false - An array is given, and values in the array are to be used
	 *		as both the option values and descriptions.
	 *	- null (default) - Same as either true or false based upon
	 *		examination of array key values in $opt.
	 *	- "[KEY:]DESC" - An array of associative arrays or objects is given.
	 *		DESC specifies the index or property of each element in $opt
	 *		to be used as the option description. KEY (if supplied) specifies
	 *		the index or property to be used as the option value. If KEY is
	 * 		not provided, DESC is also used as the option value.
	 *
	 * @param array $opt Array of control options
	 * @param mixed $assoc Define interpretation of $opt parameter (optional)
	 * @return FormMultipleControl This FormControl object
	 */
	public function options (array $opt, ?bool $assoc=null) : FormMultipleControl {

		if (!is_array($opt))
			throw new UsageException('Parameter 1 is not an array');

		// If $assoc not given, set to true or false based on $opt key values
		if ($assoc === null)
			$assoc = array_keys($opt) !== range(0, count($opt) - 1);

		// If $assoc is boolean, use options as given.
		if (is_bool($assoc)) {
			$this->options = $opt;
			$this->assoc = $assoc;
			return $this;
		}

		// $assoc must be a string
		if (!is_string($assoc))
			throw new UsageException('Parameter 2 must be bool or string');

		// For compatibility with a development version, check $assoc for
		//	leading characters 'arrays:' or 'objects:'. If so, remove.
		if (preg_match('/^(arrays|objects)\:/', $assoc))
			$assoc = substr($assoc, strpos($assoc, ':') + 1);

		// Determine KEY and DESC names
		list($key, $desc) = explode(':', "$assoc:");
		if (!$desc)
			$desc = $key;

		// Build an associative array of options.
		$this->options = [];
		$this->assoc = true;
		if (is_object($opt[0]))
			foreach ($opt as $row)
				$this->options[$row->$key] = $row->$desc;
		else
			foreach ($opt as $row)
				$this->options[$row[$key]] = $row[$desc];

		return $this;
	}

	/**
	 * Set control as read-only.
	 *
	 * @return FormMultipleControl This FormControl object
	 */
	public function readonly () : FormMultipleControl
		{ $this->attr('disabled', 'disabled'); return $this; }

	/**
	 * Set control size.
	 * 
	 * @param int $size Size of the control
	 * @return FormMultipleControl This FormControl object.
	 */
	public function size (int $size) : FormMultipleControl { $this->attr('size', $size); return $this; }
}
