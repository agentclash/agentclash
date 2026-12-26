package cmd

import (
	"errors"
	"reflect"
	"strconv"
)

// decimalValue is an integer flag that reads base 10 only. The pflag integer
// flags read base 0, so "010" becomes 8 and the command gets a different
// number with no error. Use it for each integer flag:
//
//	cmd.Flags().Var(newDecimal(20), "limit", "Maximum items to return")
type decimalValue[T int | int32 | int64] struct{ n T }

func newDecimal[T int | int32 | int64](value T) *decimalValue[T] {
	return &decimalValue[T]{n: value}
}

func (v *decimalValue[T]) Set(s string) error {
	n, err := strconv.ParseInt(s, 10, reflect.TypeFor[T]().Bits())
	if errors.Is(err, strconv.ErrRange) {
		return errors.New("value out of range")
	}
	if err != nil {
		return errors.New("must be a base-10 integer")
	}
	v.n = T(n)
	return nil
}

func (v *decimalValue[T]) String() string { return strconv.FormatInt(int64(v.n), 10) }

// Type returns the pflag name of the type ("int", "int32" or "int64"), so
// GetInt, GetInt32, GetInt64 and the schema treat the flag as a pflag integer.
func (v *decimalValue[T]) Type() string { return reflect.TypeFor[T]().String() }
