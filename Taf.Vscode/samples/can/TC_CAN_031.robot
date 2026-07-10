*** Settings ***
    Documentation        验证 gateway.dbc 中 DoorMsg.DoorRL（左后门）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN DoorMsg.DoorRL 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 DoorMsg.DoorRL（左后门）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_031] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / DoorMsg (0x106)
    [Teardown]    Log    [TC_CAN_031] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.DoorMsg.DoorRL
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.DoorMsg}    ${CAN.Gateway.DoorMsg.DoorRL}    >= 0
    Log    CAN.Gateway.DoorMsg.DoorRL 断言通过: >= 0

*** Keywords ***
