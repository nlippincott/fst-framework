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
 * A form label.
 *
 * The Form class, when generating its HTML code, will generate a label for
 * each control row. Objects of this class are returned from the
 * FormControl::label method.
 *
 * Generally, there is not need to create objects from this class, as it is
 * used internally by the Form and FormControl classes.
 */
class FormLabel {

	/// @cond
	protected FormControl $control;
	protected bool $html = false;
	protected string $label;
	/// @endcond

	/**
	 * Constructor.
	 *
	 * Objects of this class are returned by FormControl::label, and are
	 * used to print the HTML code for the label.
	 *
	 * The HTML code will include the "for" attribute to indicate the ID of
	 * the control with which the label is associated. If $control is passed
	 * as false, no "for" attribute is generated.
	 *
	 * @param string $label Label text
	 * @param object $control FormControl object with which label is associated
	 */
	public function __construct (string $label, FormControl $control) {
		$this->control = $control;
		$this->label = $label;
	}

	/**
	 * Get HTML code for the label.
	 *
	 * @return string HTML code
	 */
	public function __toString () : string {
		$label = $this->html ? $this->label : htmlspecialchars($this->label);
		return $this->control ? ('<label for="' . $this->control->id() . '">' . $label . '</label>') : ('<label>' . $label . '</label>');
	}

	/**
	 * Indicate label is given as HTML code.
	 * 
	 * Call this method to indicate that the label text was given as HTML
	 * code as opposed to plain text. Since FormLabel objects are typically
	 * not instantiated directly, call FormControl::label to retrieve
	 * FormLabel object, then call this method.
	 *
	 * @return FormControl The FormControl object associated with this label (for chaining)
	 */
	public function html () : FormControl {
		$this->html = true;
		return $this->control;
	}

	/**
	 * Get the label text.
	 *
	 * @return string Label text string
	 */
	public function label () : string { return $this->label; }
}
