# Edit with: mulle-env environment --scope project set <key> <value>
#
#
#
export PROJECT_TYPE="none"


#
#
#
export PROJECT_NAME="MulleUIVideoGenerator-test"


#
#
#
export TEST_PROJECT_NAME="MulleUIVideoGenerator"


#
#
#
export PROJECT_LANGUAGE="c"


#
#
#
export PROJECT_DIALECT="objc"


#
#
#
export PROJECT_EXTENSIONS="args"


#
#
#
export MULLE_SDE_CRAFT_TARGET="craftorder"




#
# The project under test builds with its own sourcetree config, without the
# test environment inheriting it.
#
export MULLE_SOURCETREE_CONFIG_NAME_MULLE_UI_VIDEO_GENERATOR="aex-gl"
#
#
#
export TEST_PROJECT_URL="https://github.com/MulleUI/MulleUIVideoGenerator/archive/latest.tar.gz"


#
#
#
export TEST_PROJECT_NODETYPE="tar"


#
#
#
export TEST_PROJECT_TAG="latest"


#
# The renderer is a short lived CLI and does not tear its graphics stack down
# at exit, so valgrind sees the process lifetime allocations of the context,
# the JavaScript heap and NanoVG's font caches. The suppression file documents
# each of them and matches only stacks anchored in this tool's main or in the
# named library function; uninitialised values and real leaks stay fatal.
#
export VALGRIND_OPTIONS="-q --error-exitcode=77 --leak-check=full --num-callers=500 --track-origins=yes --suppressions=${MULLE_VIRTUAL_ROOT}/mulle-uivideogenerator-valgrind.supp"


