*** Settings ***
    Documentation        验证 gateway.dbc 中 DoorMsg.DoorFL（左前门）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN DoorMsg.DoorFL 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 DoorMsg.DoorFL（左前门）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_029] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / DoorMsg (0x106)
    [Teardown]    Log    [TC_CAN_029] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.DoorMsg.DoorFL
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.DoorMsg}    ${CAN.Gateway.DoorMsg.DoorFL}    >= 0
    Log    CAN.Gateway.DoorMsg.DoorFL 断言通过: >= 0

*** Keywords ***
